import { Task, TaskCategory, TaskGenre } from "./taskTypes"

export interface FilterState {
  category_ids?: number[];
  genre_ids?: number[];
  completed?: boolean | null;
  recurring?: boolean | null;
  keyword?: string;
}

export interface DataContextType {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  categories: TaskCategory[];
  genres: TaskGenre[];
  isLoading: boolean;
  refreshData: () => void;
  fetchCategories: () => void;
  fetchGenres: () => void;
  now: number;
}
