export interface TaskCategory {
  id: number
  name: string
  color: string
}

export interface TaskGenre {
  id: number
  name: string
  color: string
  icon?: string
}

export interface Task {
  id: number
  title: string
  description?: string
  due_date?: string
  completed_date?: string
  category?: TaskCategory
  genre?: TaskGenre
}