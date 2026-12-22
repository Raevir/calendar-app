import type { GameId } from "@reavir/games";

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
  /** The game it is (@reavir/games), if it's one. */
  game?: GameId;
  /** Its game is turned off in the hub's settings: left out of the selects, its tasks out of the lists. */
  hidden?: boolean;
}

export interface Task {
  id: number;
  title: string;
  created_at: string;
  background_image?: string;
  /** Blurred preview of the background, shown while it loads (see @reavir/thumbhash). */
  background_thumbhash?: string;
  description?: string;
  due_datetime?: string;
  recurrence_type?: string;
  recurrence_value?: number;
  completed_datetime?: string;
  category?: TaskCategory;
  genre?: TaskGenre;
}

