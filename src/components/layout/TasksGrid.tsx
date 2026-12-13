import { TaskCard } from "../features/TaskCard";
import { FaSpinner } from "react-icons/fa6";
import { useData } from "../../contexts/DataContext";
import { Task } from "../../types/taskTypes";
import { GlideList } from "./GlideList";

interface TasksGridProps {
  tasks: Task[];
  readOnly?: boolean;
}

export function TasksGrid({
  tasks,
  readOnly = false,
} : TasksGridProps) {
  const { isLoading } = useData();

  if (isLoading) {
    return (
      <div className="flex justify-center my-4 max-sm:my-3">
        <FaSpinner className='w-8 h-8 text-white animate-spin' />
      </div>
    );
  }

  // Columns as wide as a card with its border (TaskCardView), centered together: the last row keeps to them, so
  // taking a card out only moves the ones after it. No scroll anchoring: GlideList measures where
  // cards end up, and the browser scrolling afterwards would throw that off.
  return (
    <GlideList className="[overflow-anchor:none] grid grid-cols-[repeat(auto-fit,calc(18.75rem+14px))] justify-center my-4 gap-4 max-sm:flex max-sm:flex-col max-sm:items-stretch max-sm:gap-3 max-sm:my-3 max-sm:px-3">
      {tasks.map((task) =>
        <TaskCard
          key={task.id}
          initialTask={task}
          readOnly={readOnly}
        />
      )}
    </GlideList>
  );
}
