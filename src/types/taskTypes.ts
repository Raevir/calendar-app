export interface TaskCategory {
  id: number;
  name: string;
  color: string;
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
  description?: string;
  due_datetime?: string;
  recurrence_type?: string;
  recurrence_value?: number;
  completed_datetime?: string;
  category?: TaskCategory;
  genre?: TaskGenre;
}

