import { useData } from "../../contexts/DataContext";
import { useFilters } from "../../contexts/FilterContext";
import { Button } from "../ui/Button";

export function FilterBar() {
  const { tasks, categories, genres } = useData();
  const { filterState, updateFilter, clearFilters, hasActiveFilters } = useFilters();

  const tasksCount = tasks.length;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select 
        value={filterState.category}
        onChange={(e) => updateFilter('category' ,e.target.value)}
        className="px-2 py-1 text-sm border rounded-md bg-slate-800 border-slate-900 text-gray-100"
      >
        <option value="all">All Categories</option>
        {categories.map(cat => (
          <option key={cat.id} value={cat.id}>{cat.name}</option>
        ))}
      </select>

      <select 
        value={filterState.genre}
        onChange={(e) => updateFilter('genre', e.target.value)}
        className="px-2 py-1 text-sm border rounded-md bg-slate-800 border-slate-900 text-gray-100"
      >
        <option value="all">All Genres</option>
        {genres.map(genre => (
          <option key={genre.id} value={genre.id}>{genre.name}</option>
        ))}
      </select>

      <select 
        value={filterState.status}
        onChange={(e) => updateFilter('status', e.target.value)}
        className="px-2 py-1 text-sm border rounded-md bg-slate-800 border-slate-900 text-gray-100"
      >
        <option value="all">All Tasks</option>
        <option value="completed">Completed</option>
        <option value="incomplete">Incomplete</option>
      </select>

      {hasActiveFilters && (
        <Button
          onClick={clearFilters}
          size='sm'
          color='error'
        >
          Clear
        </Button>
      )}

      <span className="text-sm text-gray-200 ml-auto">
        {tasksCount} {tasksCount == 1 ? 'task' : 'tasks'}
      </span>
    </div>
  );
}