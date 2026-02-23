import { invoke } from "@tauri-apps/api/core";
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
    completed: false
  });
  const inputTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null); 
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [genres, setGenres] = useState<TaskGenre[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { showToast } = useToast();

  const fetchTasks = async (dto: FilterState) => {
    try {
      console.log('dto', {dto})
      const data = await invoke("get_tasks", { dto });
      setTasks(data as Task[]);
    } catch (error) {
      showToast(`Failed to fetch tasks: ${error}`, { type: 'error', persistent: true });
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

  // Initial fetch
  useEffect(() => {
    refreshData();
  }, []);

  // Fetch tasks when filters change
  useEffect(() => {
    if (inputTimeoutRef.current) {
      clearTimeout(inputTimeoutRef.current);
      inputTimeoutRef.current = null;
    }
    
    inputTimeoutRef.current = setTimeout(() => fetchTasks(filters), 500);
  }, [filters]);

  return (
    <DataContext.Provider value={{
      tasks,
      setTasks,
      filters,
      setFilters,
      categories,
      genres,
      isLoading,
      refreshData,
      fetchCategories,
      fetchGenres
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
