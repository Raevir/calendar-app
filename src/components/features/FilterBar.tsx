import { useData } from "../../contexts/DataContext";
import { FilterState } from "../../types/filterTypes";
import { Button } from "../ui/Button";
import CustomSelect, { SelectOption } from "../input/CustomSelect";

export function FilterBar() {
  const { tasks, categories, genres, filters, setFilters } = useData();

  const updateField = (key: keyof FilterState, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value}));
  }

  const clearFilters = () => {
    setFilters({
      category_ids: [],
      genre_ids: [],
      completed: null,
      recurring: null,
      keyword: ''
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
      icon: gen.icon
    })
  );

  const statusOptions: SelectOption<boolean | null>[] = [
    {
      key: null,
      name: 'All'
    },
    {
      key: true,
      name: 'Completed'
    },
    {
      key: false,
      name: 'Incomplete'
    }
  ]

  const recurringOptions: SelectOption<boolean | null>[] = [
    {
      key: null,
      name: 'All'
    },
    {
      key: true,
      name: 'Recurring'
    },
    {
      key: false,
      name: 'Non-recurring'
    }
  ]

  const tasksCount = tasks.length;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="grid grid-cols-4 gap-2 w-full">
        <CustomSelect<number>
          value={filters.category_ids}
          onChange={(val) => updateField("category_ids", val)}
          options={categoriesOptions}
          placeholder="Select categories"
          className="col-span-2"
          multiple
        />

        <CustomSelect<boolean | null>
          value={filters.completed}
          onChange={(val) => updateField("completed", val)}
          options={statusOptions}
          placeholder="Select status"
          className="col-span-1"
        />

        <CustomSelect<boolean | null>
          value={filters.recurring}
          onChange={(val) => updateField("recurring", val)}
          options={recurringOptions}
          placeholder="Select recurring"
          className="col-span-1"
        />

        <CustomSelect<number>
          value={filters.genre_ids}
          onChange={(val) => updateField("genre_ids", val)}
          options={genresOptions}
          placeholder="Select genres"
          className="col-span-2"
          multiple
        />

        <input
          value={filters.keyword}
          onChange={(e) => updateField("keyword", e.target.value)}
          placeholder="Type keywords"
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

      <span className="text-sm text-gray-200 ml-auto">
        {tasksCount} {tasksCount == 1 ? 'task' : 'tasks'}
      </span>
    </div>
  );
}