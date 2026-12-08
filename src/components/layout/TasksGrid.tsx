import { TaskCard } from "../features/TaskCard";
import { FaSpinner } from "react-icons/fa6";
import { useData } from "../../contexts/DataContext";
import { Task } from "../../types/taskTypes";

interface TasksGridProps {
  tasks: Task[];
  readOnly?: boolean;
}

export function TasksGrid({
  tasks,
  readOnly = false,
} : TasksGridProps) {
  const { isLoading } = useData();

  return (
    <div className="flex flex-wrap justify-center my-4 gap-4 max-sm:flex-col max-sm:flex-nowrap max-sm:items-stretch max-sm:gap-3 max-sm:my-3 max-sm:px-3">
      {isLoading ? (
        <FaSpinner className='w-8 h-8 text-white animate-spin' />
      ) : (
        tasks.map((task) =>
          <TaskCard
            key={task.id}
            initialTask={task}
            readOnly={readOnly}
          />
        )
      )}
    </div>
  );
}
