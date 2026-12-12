import { useData } from "../../contexts/DataContext";
import { FilterState } from "../../types/filterTypes";
import { Button } from "../ui/Button";
import { CustomSelect, type SelectOption } from "@reavir/ui";
import { iconUrl } from "../../api/images";
import { ListRefreshing } from "../ui/Spinner";

export function FilterBar() {
  const { tasks, categories, genres, filters, setFilters } = useData();

  const updateField = (key: keyof FilterState, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value}));
  }

  const clearFilters = () => {
    setFilters({
      category_ids: [],
      genre_ids: [],
      completed: 'incompleted',
      recurring: 'all',
      keyword: '',
    })
  }

  const categoriesOptions: SelectOption<number>[] = categories.map(
    cat => ({
      key: cat.id,
      name: cat.name
    })
  );

  const genresOptions: SelectOption<number>[] = genres.map(
    gen => ({
      key: gen.id,
      name: gen.name,
      icon: gen.icon ? iconUrl(gen.icon) : undefined
    })
  );

  const statusOptions: SelectOption[] = [
    {
      key: 'all',
      name: 'All'
    },
    {
      key: 'completed',
      name: 'Completed'
    },
    {
      key: 'incompleted',
      name: 'Incompleted'
    }
  ]

  const recurringOptions: SelectOption[] = [
    {
      key: 'all',
      name: 'All'
    },
    {
      key: 'recurring',
      name: 'Recurring'
    },
    {
      key: 'nonrecurring',
      name: 'Non-recurring'
    }
  ]

  const tasksCount = tasks.length;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
        <CustomSelect<number>
          value={filters.category_ids}
          onChange={(val) => updateField("category_ids", val)}
          options={categoriesOptions}
          placeholder="Categories"
          className="col-span-2"
          multiple
        />

        <CustomSelect
          value={filters.completed}
          onChange={(val) => updateField("completed", val)}
          options={statusOptions}
          placeholder="Status"
          className="col-span-1"
        />

        <CustomSelect
          value={filters.recurring}
          onChange={(val) => updateField("recurring", val)}
          options={recurringOptions}
          placeholder="Recurring"
          className="col-span-1"
        />

        <CustomSelect<number>
          value={filters.genre_ids}
          onChange={(val) => updateField("genre_ids", val)}
          options={genresOptions}
          placeholder="Genres"
          className="col-span-2"
          multiple
        />

        <input
          value={filters.keyword}
          onChange={(e) => updateField("keyword", e.target.value)}
          placeholder="Keywords"
          className="w-full col-span-2 h-12 text-gray-100 bg-gray-800 py-2 px-3 text-left border border-gray-600 focus-outline-none focus:ring-2 focus:ring-amber-500 sm-text-sm rounded-lg"
        />
      </div>

      <Button
        onClick={clearFilters}
        size='sm'
        color='error'
      >
        Reset
      </Button>

      <span className="flex items-center gap-2 text-sm text-gray-200 ml-auto">
        <ListRefreshing />
        {tasksCount} {tasksCount == 1 ? 'task' : 'tasks'}
      </span>
    </div>
  );
}