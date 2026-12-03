import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window"
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { createContext, useContext, useState, useRef, useEffect, ReactNode } from "react";
import { Task, TaskCategory, TaskGenre } from "../types/taskTypes";
import { DataContextType, FilterState } from "../types/filterTypes";
import { useToast } from "./ToastContext";
import { toApi } from "../lib/time";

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

  const { showToast } = useToast();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const focusDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlistenRef = useRef<UnlistenFn | null>(null);
  // Cards taken out of view (e.g. after being completed), newest last; Ctrl+Z brings them back.
  const removedTasksRef = useRef<Task[]>([]);

  const fetchTasks = async (dto: FilterState) => {
    try {
      const data = await invoke("get_tasks", { dto });
      setTasks(data as Task[]);
    } catch (error) {
      showToast(`Failed to fetch tasks: ${error}`, { type: 'error', persistent: true });
    }
  };

  const removeFromView = (task: Task) => {
    removedTasksRef.current.push(task);
    setTasks(all => all.filter(t => t.id !== task.id));
    showToast(`"${task.title || 'Untitled'}" removed from view · Ctrl+Z to bring it back`, { type: 'info' });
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

  const fetchUpcomingTasks = async (dto: FilterState) => {
    try {
      const data = await invoke<Task[]>("get_upcoming_tasks", { dto });
      setUpcomingTasks(data);
    } catch (error) {
      showToast(`Failed to fetch upcoming tasks: ${error}`, { type: 'error', persistent: true });
    }
  };

  const createTask = async () => {
    // Start of the selected day in local time, or a week from now; sent to the backend as UTC.
    const dueDate = toApi(selectedDay
      ? new Date(selectedDay.getFullYear(), selectedDay.getMonth(), selectedDay.getDate())
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

    const newTask = {
      title: "",
      due_datetime: dueDate,
      category_id: filters.category_ids?.[0] ?? null,
      genre_id: filters.genre_ids?.[0] ?? null,
    };
  
    try {
      const createdTask = await invoke<Task>("create_task", { dto: newTask });
      
      setTasks(prevTasks => [createdTask, ...prevTasks]);
      showToast('Task created successfully', { type: 'success' });
    } catch (error) {
      showToast(`Failed to create task: ${error}`, { type: 'error' });
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await invoke("get_all_categories");
      setCategories(data as TaskCategory[]);
    } catch (error) {
      showToast(`Failed to fetch categories: ${error}`, { type: 'error', persistent: true });
    }
  };

  const fetchGenres = async () => {
    try {
      const data = await invoke("get_all_genres");
      setGenres(data as TaskGenre[]);
    } catch (error) {
      showToast(`Failed to fetch gen: ${error}`, { type: 'error', persistent: true });
    }
  };

  const refreshData = async () => {
    setIsLoading(true);
    try {
      await Promise.all([fetchTasks(filters), fetchCategories(), fetchGenres()]);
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

    const handleFocuseChanged = async ({ payload: focused }: { payload: boolean }) => {
      if (focusDebounceRef.current) clearTimeout(focusDebounceRef.current);

      focusDebounceRef.current = setTimeout(async () => {
        const window = getCurrentWindow();
        const minimized = await window.isMinimized();
      
        const actuallyActive = focused && !minimized;
        setWindowActive(actuallyActive);

        if (actuallyActive) {
          updateNow();
          startInterval();
        } else {
          stopInterval();
        }
      }, 100);
    };

    getCurrentWindow()
      .onFocusChanged(handleFocuseChanged)
      .then(unlisten => {
        unlistenRef.current = unlisten;
      });

    startInterval();

    return () => {
      stopInterval();
      if (focusDebounceRef.current) clearTimeout(focusDebounceRef.current);
      if (unlistenRef.current) unlistenRef.current();
    };
  }, []);

  // Initial fetch
  useEffect(() => {
    refreshData();
  }, []);

  // Refetch when the backend creates tasks in the background (recurring tasks)
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const showUpcomingRef = useRef(showUpcoming);
  showUpcomingRef.current = showUpcoming;

  useEffect(() => {
    const unlisten = listen("tasks-changed", () => {
      fetchTasks(filtersRef.current);
      if (showUpcomingRef.current) fetchUpcomingTasks(filtersRef.current);
    });
    return () => {
      unlisten.then(fn => fn());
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
    inputTimeoutRef.current = setTimeout(() => fetchTasks(filters), 200);
  }, [filters]);

  // Fetch upcoming tasks when the preview is shown and whenever filters change while it is shown
  useEffect(() => {
    if (!showUpcoming) return;

    const timeout = setTimeout(() => fetchUpcomingTasks(filters), 200);
    return () => clearTimeout(timeout);
  }, [showUpcoming, filters]);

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
      now,
      showUpcoming,
      setShowUpcoming,
      upcomingTasks,
      removeFromView,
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
