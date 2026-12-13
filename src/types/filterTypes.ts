import { Task, TaskCategory, TaskGenre } from "./taskTypes"
import type { TaskEditValues } from "../components/features/TaskEditModal"

export interface FilterState {
  category_ids?: number[];
  genre_ids?: number[];
  completed?: 'all' | 'completed' | 'incompleted';
  recurring?: 'all' | 'recurring' | 'nonrecurring';
  keyword?: string;
}

/** A task not saved yet, with a newly picked background image (a data URL) to start with. */
export interface NewTaskDraft extends Task {
  pickedImage?: string | null;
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
  /** Opens the new task form; nothing is saved until it's submitted. */
  createTask: () => void;
  /** Opens the new task form filled in as a copy, with the image picked for it, if any. */
  duplicateTask: (source: Task, image: string | null) => void;
  /** The task in the new task form, not saved yet; null when the form is closed. */
  newTaskDraft: NewTaskDraft | null;
  /** Creates the task from the new task form, with its picked image; false if it failed. */
  saveNewTask: (values: TaskEditValues, image: string | null) => Promise<boolean>;
  closeNewTask: () => void;
  now: number;
  showUpcoming: boolean;
  setShowUpcoming: React.Dispatch<React.SetStateAction<boolean>>;
  upcomingTasks: Task[];
  /** Takes a card out of the list without deleting the task; Ctrl+Z restores the latest one. */
  removeFromView: (task: Task) => void;
  /** Keeps a card that no longer matches the filter through refetches; returns what lets go of it. */
  holdInView: (id: number) => () => void;
  /** Marks a completed task as not done again and brings its card back. */
  undoComplete: (task: Task) => Promise<void>;
  /** The task list (or the upcoming preview) is being fetched. */
  isRefreshing: boolean;
  /** A new task is being created. */
  isCreating: boolean;
}
