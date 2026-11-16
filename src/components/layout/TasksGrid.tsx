import { TaskCard } from "../features/TaskCard";
import { FaSpinner } from "react-icons/fa6";
import { useData } from "../../contexts/DataContext";
import { useState, useEffect } from "react";
import { Task } from "../../types/taskTypes";

interface TasksGridProps {
  tasks: Task[];
  readOnly?: boolean;
}

export function TasksGrid({
  tasks,
  readOnly = false,
} : TasksGridProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [lastDeletedTask, setLastDeletedTask] = useState<Task | null>(null);

  const { setTasks, isLoading, createTask } = useData();

  const handleTaskUnselect = () => {
    setSelectedTask(null);
  };

  const handleTaskSelect = (task: Task) => {
    setSelectedTask(task);
  };

  const addLocalTask = (taskToAdd: Task | null) => {
    if (!lastDeletedTask || !taskToAdd) return;

    const findInsertIndex = () => {
      if (tasks.length === 0) return 0;

      const dueDateToInsert = lastDeletedTask.due_datetime ? new Date(lastDeletedTask.due_datetime) : Infinity;
      if (dueDateToInsert === Infinity) return tasks.length;

      for (let i = 0; i < tasks.length; i++) {
        const currentTaskDue = tasks[i].due_datetime 
          ? new Date(tasks[i].due_datetime!)
          : Infinity;
        
        if (currentTaskDue === Infinity || dueDateToInsert < currentTaskDue) {
          return  i;
        }
      }

      return  tasks.length;
    }

    const insertIndex = findInsertIndex();
    
    setTasks(prevTasks => {
      const newTasks = [
        ...prevTasks.slice(0, insertIndex),
        taskToAdd,
        ...prevTasks.slice(insertIndex)
      ];
      
      return newTasks;
    });
  };

  const deleteLocalTask = (task: Task) => {
    setTasks(allTasks => {
      return allTasks.filter(t => t.id !== task.id);
    });
  };

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;

      const isTyping = target.tagName === 'INPUT' ||
                       target.tagName === 'TEXTAREA' ||
                       target.isContentEditable;
      
      if (isTyping || readOnly) return;
      
      if (e.ctrlKey) {
        switch(e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            e.stopPropagation();
            if (!lastDeletedTask) break;

            addLocalTask(lastDeletedTask);
            setLastDeletedTask(null);
            break;

          case 'x':
            e.preventDefault();
            e.stopPropagation();
            if (!selectedTask) break;

            setLastDeletedTask(selectedTask);
            deleteLocalTask(selectedTask);
            setSelectedTask(null);
            break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [selectedTask, tasks, createTask, readOnly]);

  return (
    <div className="flex flex-wrap justify-center my-4 gap-4">
      {isLoading ? (
        <FaSpinner className='w-8 h-8 text-white animate-spin' />
      ) : (
        tasks.map((task) =>
          <TaskCard
            key={task.id}
            initialTask={task}
            readOnly={readOnly}
            isSelected={!readOnly && task === selectedTask}
            onSelect={readOnly ? undefined : () => handleTaskSelect(task)}
            onUnselect={readOnly ? undefined : () => handleTaskUnselect()}
          />
        )
      )}
    </div>
  );
}
