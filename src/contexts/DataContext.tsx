import { invoke } from "@tauri-apps/api/core";
import { createContext, useState, useContext, useEffect, ReactNode } from "react";
import { Task, TaskCategory, TaskGenre } from "../types/taskTypes";
import { DataContextType } from "../types/filterTypes";

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider = ({
  children
} : {
  children: ReactNode
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [genres, setGenres] = useState<TaskGenre[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchTasks = async () => {
    try {
      const data = await invoke("get_all_tasks");
      setTasks(data as Task[]);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await invoke("get_all_categories");
      setCategories(data as TaskCategory[]);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchGenres = async () => {
    try {
      const data = await invoke("get_all_genres");
      setGenres(data as TaskGenre[]);
    } catch (error) {
      console.error(error);
    }
  };

  const refreshData = async () => {
    setIsLoading(true);
    try {
      await Promise.all([fetchTasks(), fetchCategories(), fetchGenres()]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  return (
    <DataContext.Provider value={{
      tasks,
      setTasks,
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
