import { useEffect } from "react";
import { TaskCard } from "../features/TaskCard";
import { FaXmark } from "react-icons/fa6";
import { dateKey } from "../../lib/time";
import { Task } from "../../types/taskTypes";

interface TasksModalProps {
  selectedDay: Date;
  tasksByDate: Map<string, Task[]>;
  hideModal: () => void;
}

export function TasksModal({
  selectedDay,
  tasksByDate,
  hideModal
}: TasksModalProps) {
  // Remove scroll from main view
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideModal();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);


  return (
    <div className="fixed inset-0 bg-black/95 flex justify-center z-50">
      {/* Content */}
      <div className="mt-16 bg-gray-900 rounded-lg border border-gray-800 w-180 h-fit max-h-175 overflow-hidden flex flex-col items-center">
        {/* Fixed Header */}
        <div className="px-4 py-3 border-b border-gray-800">
          <span className="font-semibold text-2xl font-mono">
            {selectedDay.toLocaleDateString()}
          </span>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4">
          {(() => {
            const key = dateKey(selectedDay);
            const dayTasks = tasksByDate.get(key) ?? [];

            if (dayTasks.length === 0)
              return <div className="text-sm text-gray-400">No tasks</div>;

            return (
              <div className="flex flex-wrap justify-center w-fit my-4 gap-4">
                {dayTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    initialTask={task}
                  />
                ))}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Close Button */}
      <button
        onClick={hideModal}
        className="absolute top-12 right-4 text-gray-400 hover:text-white"
      >
        <FaXmark className="w-5 h-5" />
      </button>
    </div>
  );
}