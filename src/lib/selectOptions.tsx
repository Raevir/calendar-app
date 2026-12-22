// Categories and genres as the options of a dropdown (@reavir/ui's CustomSelect): the filters and
// the edit form.
import type { SelectOption } from "@reavir/ui";
import { iconUrl } from "../api/images";
import { CategoryChip } from "../components/ui/CategoryChip";
import { TaskCategory, TaskGenre } from "../types/taskTypes";

export const categoryOptions = (categories: TaskCategory[]): SelectOption<number>[] =>
  categories.map(c => ({ key: c.id, name: c.name, content: <CategoryChip category={c} className="text-sm" /> }));

/** Not those of a game turned off in the hub's settings. */
export const genreOptions = (genres: TaskGenre[]): SelectOption<number>[] =>
  genres.filter(g => !g.hidden).map(g => ({ key: g.id, name: g.name, icon: g.icon ? iconUrl(g.icon) : undefined }));
