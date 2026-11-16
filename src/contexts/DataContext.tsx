import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window"
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { createContext, useContext, useState, useRef, useEffect, ReactNode } from "react";
import { Task, TaskCategory, TaskGenre } from "../types/taskTypes";
import { DataContextType, FilterState } from "../types/filterTypes";
import { useToast } from "./ToastContext";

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

  const fetchTasks = async (dto: FilterState) => {
    try {
      const data = await invoke("get_tasks", { dto });
      setTasks(data as Task[]);
    } catch (error) {
      showToast(`Failed to fetch tasks: ${error}`, { type: 'error', persistent: true });
    }
  };

  const fetchUpcomingTasks = async (dto: FilterState) => {
    try {
      const data = await invoke<Task[]>("get_upcoming_tasks", { dto });
      setUpcomingTasks(data);
    } catch (error) {
      showToast(`Failed to fetch upcoming tasks: ${error}`, { type: 'error', persistent: true });
    }
  };

  const createTask = async () => {
    const dueDate = selectedDay
      ? new Date(Date.UTC(
          selectedDay.getFullYear(),
          selectedDay.getMonth(),
          selectedDay.getDate(),
        )).toISOString()
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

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
