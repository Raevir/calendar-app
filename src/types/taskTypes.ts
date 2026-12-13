export interface TaskCategory {
  id: number;
  name: string;
  color: string;
  /** Its tasks' notifications start this many hours before they are due (24: all of them). */
  reminder_hours: number;
}

export interface TaskGenre {
  id: number;
  name: string;
  colors: string[];
  icon?: string;
}

export interface Task {
  id: number;
  title: string;
  created_at: string;
  background_image?: string;
  /** Blurred preview of the background, shown while it loads (see src/lib/thumbhash.ts). */
  background_thumbhash?: string;
  description?: string;
  due_datetime?: string;
  recurrence_type?: string;
  recurrence_value?: number;
  completed_datetime?: string;
  category?: TaskCategory;
  genre?: TaskGenre;
}

