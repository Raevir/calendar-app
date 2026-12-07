import { Task, TaskCategory, TaskGenre } from "./taskTypes"

export interface FilterState {
  category_ids?: number[];
  genre_ids?: number[];
  completed?: 'all' | 'completed' | 'incompleted';
  recurring?: 'all' | 'recurring' | 'nonrecurring';
  keyword?: string;
}

export interface DataContextType {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  selectedDay: Date | null;
  setSelectedDay: React.Dispatch<React.SetStateAction<Date | null>>;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  categories: TaskCategory[];
  genres: TaskGenre[];
  isLoading: boolean;
  refreshData: () => void;
  fetchCategories: () => void;
  fetchGenres: () => void;
  createTask: () => void;
  now: number;
  showUpcoming: boolean;
  setShowUpcoming: React.Dispatch<React.SetStateAction<boolean>>;
  upcomingTasks: Task[];
  /** Takes a card out of the list without deleting the task; Ctrl+Z restores the latest one. */
  removeFromView: (task: Task) => void;
  /** Marks a completed task as not done again and brings its card back. */
  undoComplete: (task: Task) => Promise<void>;
  /** The task list (or the upcoming preview) is being fetched. */
  isRefreshing: boolean;
  /** A new task is being created. */
  isCreating: boolean;
}
