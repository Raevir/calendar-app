import { Task, TaskCategory, TaskGenre } from "./taskTypes"

export interface FilterState {
  category: string;
  genre: string;
  status: string;
}

export interface FilterContextType {
  filterState: FilterState;
  updateFilter: (key: keyof FilterState, value: string) => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
}

export interface DataContextType {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  categories: TaskCategory[];
  genres: TaskGenre[];
  isLoading: boolean;
  refreshData: () => void;
  fetchCategories: () => void;
  fetchGenres: () => void;
}