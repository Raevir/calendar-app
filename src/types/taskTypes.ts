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
  background_image?: string;
  description?: string;
  due_datetime?: string;
  recurrence_datetime?: string;
  completed_datetime?: string;
  category?: TaskCategory;
  genre?: TaskGenre;
}

