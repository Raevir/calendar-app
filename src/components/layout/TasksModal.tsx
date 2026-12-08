import { useEffect } from "react";
import { FaXmark } from "react-icons/fa6";
import { Task } from "../../types/taskTypes";
import { TasksGrid } from "./TasksGrid";

interface TasksModalProps {
  selectedDay: Date;
  tasks: Task[];
  hideModal: () => void;
  readOnly?: boolean;
}

export function TasksModal({
  selectedDay,
  tasks,
  hideModal,
  readOnly = false,
} : TasksModalProps) {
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
    <div className="fixed inset-x-0 bottom-0 top-(--cal-frame-top) bg-black/95 flex justify-center z-50">
      {/* Content */}
      <div className="mt-16 mx-2 md:mx-0 bg-gray-900 rounded-lg border border-gray-800 w-full max-w-180 h-fit max-h-[min(43.75rem,calc(100dvh-var(--cal-frame-top)-5rem))] overflow-hidden flex flex-col items-center">
        {/* Fixed Header */}
        <div className="px-4 py-3 border-b border-gray-800">
          <span className="font-semibold text-2xl font-mono">
            {selectedDay.toLocaleDateString()}
          </span>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4">
          <TasksGrid
            tasks={tasks}
            readOnly={readOnly}
          />
        </div>
      </div>

      {/* Close Button */}
      <button
        onClick={hideModal}
        className="absolute top-10 right-4 md:top-12 text-gray-400 hover:text-white"
      >
        <FaXmark className="w-5 h-5" />
      </button>
    </div>
  );
}