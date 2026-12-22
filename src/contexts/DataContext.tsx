import { createContext, useContext, useState, useRef, useEffect, ReactNode } from "react";
import { onHiddenGamesChange } from "@reavir/games";
import { Task, TaskCategory, TaskGenre } from "../types/taskTypes";
import { DataContextType, FilterState, NewTaskDraft } from "../types/filterTypes";
import { useToast } from "./ToastContext";
import { toApi } from "../lib/time";
import { isTauri } from "../lib/platform";
import * as tasksApi from "../api/tasks";
import { getCategories } from "../api/categories";
import { getGenres, seedReferenceData } from "../api/genres";
import { subscribeToChanges } from "../api/realtime";
import { saveTimezone } from "../api/settings";
import { describeError } from "../api/errors";
import type { TaskEditValues } from "../components/features/TaskEditModal";

/** Inserts a task where the backend would list it: by due date (no due date last), then newest first. */
function insertInListOrder(tasks: Task[], task: Task): Task[] {
  const key = (t: Task) => [t.due_datetime ? 0 : 1, t.due_datetime ?? '', t.created_at] as const;
  const [aNull, aDue, aCreated] = key(task);
  const index = tasks.findIndex(t => {
    const [bNull, bDue, bCreated] = key(t);
    return aNull !== bNull ? aNull < bNull : aDue !== bDue ? aDue < bDue : aCreated > bCreated;
  });
  return index < 0 ? [...tasks, task] : [...tasks.slice(0, index), task, ...tasks.slice(index)];
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider = ({
  children
} : {
  children: ReactNode
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filters, setFilters] = useState<FilterState>({
    category_ids: [],
    genre_ids: [],
    completed: 'incompleted',
    recurring: 'all',
    keyword: '',
  });
  const inputTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null); 
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [genres, setGenres] = useState<TaskGenre[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [windowActive, setWindowActive] = useState(true);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [upcomingTasks, setUpcomingTasks] = useState<Task[]>([]);
  // Task list fetches in progress, and whether a new task is being created; shown on screen.
  const [listFetches, setListFetches] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  // The task in the new task form, not saved yet; null when the form is closed.
  const [newTaskDraft, setNewTaskDraft] = useState<NewTaskDraft | null>(null);

  /** Runs a list fetch, counted in `listFetches`. */
  const countFetch = async (fetch: () => Promise<void>) => {
    setListFetches(n => n + 1);
    try {
      await fetch();
    } finally {
      setListFetches(n => n - 1);
    }
  };

  const { showToast } = useToast();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const focusDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);
  // Cards taken out of view (e.g. after being completed), newest last; Ctrl+Z brings them back.
  const removedTasksRef = useRef<Task[]>([]);

  // Ids of cards that no longer match the filter but are still shown (see holdInView).
  const heldIdsRef = useRef(new Set<number>());
  const latestFetchRef = useRef(0);

  const fetchTasks = (dto: FilterState) => countFetch(async () => {
    const fetchNumber = ++latestFetchRef.current;
    try {
      const fetched = await tasksApi.getTasks(dto);
      if (fetchNumber !== latestFetchRef.current) return; // a newer fetch has the current filters
      const fetchedIds = new Set(fetched.map(t => t.id));
      const heldIds = new Set(heldIdsRef.current);
      setTasks(all => all
        .filter(t => heldIds.has(t.id) && !fetchedIds.has(t.id))
        .reduce(insertInListOrder, fetched));
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  });

  /** Keeps a card in the list through refetches until it has left; returns what lets go of it. */
  const holdInView = (id: number) => {
    heldIdsRef.current.add(id);
    return () => { heldIdsRef.current.delete(id); };
  };

  // Only this version of the task: if it changed meanwhile (e.g. completion undone), it stays.
  const removeFromView = (task: Task) => {
    removedTasksRef.current.push(task);
    setTasks(all => all.filter(t => !(t.id === task.id && t.completed_datetime === task.completed_datetime)));
  };

  /** Marks a just-completed task as not done and brings its card back, wherever it went. */
  const undoComplete = async (task: Task) => {
    try {
      const restored = await tasksApi.completeTask(task.id, null);
      removedTasksRef.current = removedTasksRef.current.filter(t => t.id !== task.id);
      setTasks(all => all.some(t => t.id === restored.id)
        ? all.map(t => (t.id === restored.id ? restored : t))
        : insertInListOrder(all, restored));
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };

  const restoreLastRemoved = () => {
    const task = removedTasksRef.current.pop();
    if (!task) return;
    setTasks(all => all.some(t => t.id === task.id) ? all : insertInListOrder(all, task));
  };

  // Ctrl+Z restores the card most recently removed from view (not while typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) return;
      e.preventDefault();
      restoreLastRemoved();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Kept up to date with the task list, not only while shown, so switching to Upcoming is instant.
  const fetchUpcomingTasks = (dto: FilterState) => countFetch(async () => {
    try {
      setUpcomingTasks(await tasksApi.getUpcomingTasks(dto));
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  });

  /**
   * Opens the new task form (NewTaskModal) with a draft: nothing is saved until it's submitted.
   * Due at the start of the selected day, or a week from now; in the filtered category and genre.
   */
  const createTask = () => {
    const due = selectedDay
      ? new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate())
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    setNewTaskDraft({
      id: 0,
      title: "",
      created_at: toApi(new Date()),
      due_datetime: toApi(due),
      category: categories.find(c => c.id === filters.category_ids?.[0]),
      genre: genres.find(g => g.id === filters.genre_ids?.[0]),
    });
  };

  /** Opens the new task form with a copy of a task: not done, and repeating (if it does) from now. */
  const duplicateTask = (source: Task, image: string | null) => {
    setNewTaskDraft({
      ...source,
      id: 0,
      created_at: toApi(new Date()),
      completed_datetime: undefined,
      pickedImage: image,
    });
  };

  /**
   * Creates the task from the new task form, then uploads its background (which is stored under
   * the task's id). Returns false if it couldn't be created, so the form stays open.
   */
  const saveNewTask = async (values: TaskEditValues, image: string | null): Promise<boolean> => {
    setIsCreating(true);
    try {
      let created = await tasksApi.createTask({
        title: values.title,
        description: values.description,
        due_datetime: values.due_datetime,
        category_id: values.category_id,
        genre_id: values.genre_id,
        created_at: values.created_at ?? undefined,
        recurrence_type: values.recurrence_type || null,
        recurrence_value: values.recurrence_type ? values.recurrence_value : null,
        // A copy shares its source's image file (files are never changed or deleted).
        background_image: newTaskDraft?.background_image,
        background_thumbhash: newTaskDraft?.background_thumbhash,
      });

      let imageFailed = false;
      if (image) {
        try {
          created = await tasksApi.updateTask(created.id, { background_image: image });
        } catch (error) {
          imageFailed = true;
          showToast(`Task created, but its image wasn't saved: ${describeError(error)}`, { type: 'error' });
        }
      }

      setTasks(prevTasks => [created, ...prevTasks]);
      if (!imageFailed) showToast('Task created', { type: 'success' });
      setNewTaskDraft(null);
      return true;
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
      return false;
    } finally {
      setIsCreating(false);
    }
  };

  const fetchCategories = async () => {
    try {
      setCategories(await getCategories());
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };

  const fetchGenres = async () => {
    try {
      const fetched = await getGenres();
      setGenres(fetched);
      // A genre whose game was turned off leaves the filter too (it's out of the select).
      const hidden = new Set(fetched.filter(g => g.hidden).map(g => g.id));
      setFilters(f => (f.genre_ids?.some(id => hidden.has(id)) ? { ...f, genre_ids: f.genre_ids.filter(id => !hidden.has(id)) } : f));
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };

  const refreshData = async () => {
    setIsLoading(true);
    try {
      await Promise.all([fetchTasks(filters), fetchCategories(), fetchGenres()]);
      fetchUpcomingTasks(filters);
    } finally {
      setIsLoading(false);
    }
  };

  // Update `now` state every minute when window is in focus
  useEffect(() => {
    const updateNow = () => setNow(Date.now());

    const startInterval = () => {
      if (!intervalRef.current && windowActive) {
        intervalRef.current = setInterval(updateNow, 60_000)
      }
    };

    const stopInterval = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const setActive = (active: boolean) => {
      setWindowActive(active);
      if (active) {
        updateNow();
        startInterval();
      } else {
        stopInterval();
      }
    };

    if (isTauri()) {
      // Desktop app: active while the window is focused and not minimized.
      import("@tauri-apps/api/window").then(({ getCurrentWindow }) => {
        const appWindow = getCurrentWindow();
        return appWindow.onFocusChanged(({ payload: focused }) => {
          if (focusDebounceRef.current) clearTimeout(focusDebounceRef.current);
          focusDebounceRef.current = setTimeout(async () => {
            setActive(focused && !(await appWindow.isMinimized()));
          }, 100);
        });
      }).then(unlisten => {
        unlistenRef.current = unlisten;
      });
    } else {
      // Browser / installed web app: active while the page is visible.
      const onVisibilityChange = () => setActive(document.visibilityState === 'visible');
      document.addEventListener('visibilitychange', onVisibilityChange);
      unlistenRef.current = () => document.removeEventListener('visibilitychange', onVisibilityChange);
    }

    startInterval();

    return () => {
      stopInterval();
      if (focusDebounceRef.current) clearTimeout(focusDebounceRef.current);
      if (unlistenRef.current) unlistenRef.current();
    };
  }, []);

  // Initial fetch, after making sure a new account has the default categories and genres
  useEffect(() => {
    // Failures here are logged, not shown: nothing to do about them, and loading reports its own.
    seedReferenceData()
      .catch(error => console.error(error))
      .finally(refreshData);
    saveTimezone().catch(error => console.error(error));
  }, []);

  // Refetch when data changes elsewhere: on another device, or new occurrences of recurring tasks
  // created by the server
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  useEffect(() => {
    // Several changes often arrive together (e.g. a new occurrence and its predecessor), so wait
    // for them to settle before refetching.
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const debounced = (name: string, fn: () => void) => () => {
      clearTimeout(timers.get(name));
      timers.set(name, setTimeout(fn, 300));
    };

    const refetchTasks = () => {
      fetchTasks(filtersRef.current);
      fetchUpcomingTasks(filtersRef.current);
    };

    const refetchAll = debounced('all', () => { fetchCategories(); fetchGenres(); refetchTasks(); });

    const unsubscribe = subscribeToChanges({
      tasks: debounced('tasks', refetchTasks),
      // Tasks show their category and genre, so they are refetched too.
      categories: debounced('categories', () => { fetchCategories(); refetchTasks(); }),
      genres: debounced('genres', () => { fetchGenres(); refetchTasks(); }),
    });
    // A game turned off or on in the hub's settings: its genre leaves or joins the selects, its
    // tasks the lists.
    const stopGames = onHiddenGamesChange(debounced('genres', () => { fetchGenres(); refetchTasks(); }));

    // Changes made while the page was hidden or offline never arrive: phones (iOS above all) freeze
    // background web apps and drop the Realtime connection. Opening the app again, e.g. from a
    // reminder, only brings the existing page to the front, so catch up then.
    const onVisibilityChange = () => { if (document.visibilityState === 'visible') refetchAll(); };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', refetchAll);

    return () => {
      unsubscribe();
      stopGames();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', refetchAll);
      timers.forEach(clearTimeout);
    };
  }, []);

  // Fetch tasks when filters change
  useEffect(() => {
    if (inputTimeoutRef.current) {
      clearTimeout(inputTimeoutRef.current);
      inputTimeoutRef.current = null;
    }

    // A fresh list makes earlier removals meaningless to undo
    removedTasksRef.current = [];
    inputTimeoutRef.current = setTimeout(() => {
      fetchTasks(filters);
      fetchUpcomingTasks(filters);
    }, 200);
  }, [filters]);

  // The preview is fetched with the list, so it's there at once; opening it refreshes it quietly
  // (next occurrences move on with time).
  useEffect(() => {
    if (showUpcoming) fetchUpcomingTasks(filtersRef.current);
  }, [showUpcoming]);

  return (
    <DataContext.Provider value={{
      tasks,
      setTasks,
      selectedDay,
      setSelectedDay,
      filters,
      setFilters,
      categories,
      genres,
      isLoading,
      refreshData,
      fetchCategories,
      fetchGenres,
      createTask,
      duplicateTask,
      newTaskDraft,
      saveNewTask,
      closeNewTask: () => setNewTaskDraft(null),
      now,
      showUpcoming,
      setShowUpcoming,
      upcomingTasks,
      removeFromView,
      holdInView,
      undoComplete,
      isRefreshing: listFetches > 0,
      isCreating,
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used within DataProvider');
  return context;
};
