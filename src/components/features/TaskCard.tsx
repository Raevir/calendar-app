import { invoke } from "@tauri-apps/api/core";
import { useContext, useState } from 'react';
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { Task, TaskCategory, TaskGenre } from "../../types";
import { Button } from '../ui/Button';
import { ToastContext } from "./ToastProvider";
import { 
  FaCalendarCheck, 
  FaCalendarXmark,
  FaTrash
 } from 'react-icons/fa6';

interface TaskCardProps {
  initialTask: Task
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>,
  categories?: TaskCategory[]
  genres?: TaskGenre[]
}

export function TaskCard({
  initialTask,
  setTasks,
  categories = [],
  genres = []
}: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [task, setTask] = useState(initialTask);
  const [localDate, setLocalDate] = useState(task.due_date?.split('T')[0] || '');
  const { showToast } = useContext(ToastContext);

  const handleSave = async () => {

    try {
      const updateDto = {
        id: task.id,
        title: task.title,
        description: task.description || null,
        due_date: localDate || null,
        category_id: task.category?.id || null,
        genre_id: task.genre?.id || null
      };

      const updatedTask = await invoke<Task>("update_task", { dto: updateDto });

      setTask(updatedTask);
      setTasks(allTasks => {
        return allTasks.map(t =>
          t.id === updatedTask.id ? updatedTask : t
        );
      });

      showToast('Task updated successfully', { type: 'success' });
      setIsEditing(false);
    } catch (error) {
      showToast(`Failed to update task: ${error}`, { type: 'error', persistent: true });
    }
  };

  const handleDelete = async() => {
    try {
      if (!confirm(`Are you sure you want to delete the task: ${task.title}?`)) {
        return;
      }
  
      await invoke<Task>("delete_task", { id: task.id });

      setTasks(allTasks => {
        return allTasks.filter(t => t.id !== task.id);
      });

      showToast('Task deleted successfully', { type: 'success' });
      setIsEditing(false);
    } catch (error) {
      showToast(`Failed to delete task: ${error}`, { type: 'error', persistent: true });
    }
  }

  const handleCancel = () => {
    setTask(initialTask);
    setIsEditing(false);
  };

  const handleComplete = async () => {
    try {
      const newCompletedValue = !task.completed;

      const updateDto = {
        id: task.id,
        completed: newCompletedValue
      };

      const updatedTask = await invoke<Task>("update_task", { dto: updateDto });

      setTask(updatedTask);
      setTasks(allTasks => {
        return allTasks.map(t =>
          t.id === updatedTask.id ? updatedTask : t
        );
      });

      showToast(`Task marked as ${newCompletedValue ? 'completed' : 'incomplete'}`, { type: 'success' });

    } catch (error) {
      showToast(`Failed to toggle task completion: ${error}`, { type: 'error', persistent: true });
    }
  };

  const isPastDue = (dueDate?: string) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  const isDueSoon = (dueDate?: string) => {
    if (!dueDate) return false;
  
    const now = new Date();
    const due = new Date(dueDate);
  
    if (due < now) return false;
  
    const diffMs = due.getTime() - now.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
  
    return diffDays <= 3;
  };
  
  const hasMissingInfo = !task.category || !task.genre;
  const pastDue = isPastDue(task.due_date);

  const needsAttention =
    hasMissingInfo ||
    isPastDue(task.due_date) ||
    isDueSoon(task.due_date);

  const variant = needsAttention ? "rotate" : "linear";
  
  const colors = pastDue ? ['#F43F5E', '#E11D48', '#9F1239']
      : hasMissingInfo ? ['#4F46E5', '#7E22CE', '#831843']
      : [task.category!.color, task.genre!.color];

  return (
    <GradientBorderWrapper
      padding="p-[5px]"
      variant={variant}
      colors={colors}
    >
      <div className={`flex flex-col relative group text-white bg-black p-4 rounded-lg w-[300px] h-[300px]`}>
        {/* Edit/Save buttons */}
        <div className="absolute top-4 right-4 flex flex-col opacity-0 group-hover:opacity-100 transition-opacity">
          {!isEditing ? (
            <Button onClick={() => setIsEditing(true)} color='info' size='sm' className='h-16 w-16 rounded-none'>
              Edit
            </Button>
          ) : (
            <>
              <Button onClick={handleSave} color='success' size='sm' className='h-8 w-16 rounded-none'>
                Save
              </Button>
              
              <Button onClick={handleCancel} color='info' size='sm' className='h-8 w-16 rounded-none'>
                Cancel
              </Button>
            </>
          )}
        </div>

        {/* Header */}
        <div className="flex justify-between items-start">
          {isEditing ? (
            <input
              type='text'
              value={task.title}
              onChange={(e) => setTask({ ...task, title: e.target.value })}
              className='bg-gray-800 text-white px-2 py-1 rounded text-lg font-semibold w-full mr-2'
            />
          ) : (
            <h3 className="text-lg font-semibold">{task.title}</h3>
          )}
          {task.genre?.icon && (
            <img
              src={`/icons/${task.genre.icon}`}
              alt={task.genre.name}
              className='w-16 h-16 object-contain'
            />
          )}
        </div>

        {/* Description */}
        {isEditing ? (
          <textarea
            value={task.description || ''}
            onChange={(e) => setTask({ ...task, description: e.target.value })}
            className='bg-gray-800 text-white px-2 py-1 rounded text-sm mt-2 w-full'
            placeholder='Add description...'
            rows={3}
          />
        ) : (
          task.description && (
            <p className='text-sm text-gray-300 mt-2 line-clamp-3'>
              {task.description}
            </p>
          )
        )}

        {/* Category & Genre Selectors */}
        <div className="flex flex-col gap-2 mt-auto">
          {/* Category Select */}
          <div className="flex justify-center w-full gap-2">
              {isEditing ? (
                <>
                  <span className="text-xs text-gray-400 w-16">Category:</span>
                  <select
                    value={task.category?.id || ''}
                    onChange={(e) => {
                      const categoryId = parseInt(e.target.value);
                      const category = categories.find(c => c.id === categoryId);
                      setTask({ ...task, category });
                    }}
                    className="bg-gray-800 text-white text-xs px-2 py-1 rounded flex-1"
                  >
                    <option value="">None</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <span 
                  className="text-xs px-2 py-1 rounded-full"
                  style={{ 
                    backgroundColor: task.category?.color + '20',
                    color: task.category?.color,
                    border: `1px solid ${task.category?.color}40`
                  }}
                >
                  {task.category?.name || 'Uncategorized'}
                </span>
              )}
          </div>

          {/* Genre Select */}
          {isEditing && (
            <div className="flex w-full items-center gap-2">
              <span className="text-xs text-gray-400 w-16">Genre:</span>
              <select
                value={task.genre?.id || ''}
                onChange={(e) => {
                  const genreId = parseInt(e.target.value);
                  const genre = genres.find(g => g.id === genreId);
                  setTask({ ...task, genre });
                }}
                className="bg-gray-800 text-white text-xs px-2 py-1 rounded flex-1"
              >
                <option value="">None</option>
                {genres.map(gen => (
                  <option key={gen.id} value={gen.id}>
                    {gen.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-4 border-t border-gray-800">
          <div className="flex justify-between items-center">
            {/* Due Date */}
            {isEditing ? (
              <input
                type='date'
                value={localDate}
                onChange={(e) => setLocalDate(e.target.value)}
                className='bg-gray-800 text-white text-xs px-2 py-1 rounded'
              />
            ): (
              <span className='text-xs text-gray-400'>
                Due: {task.due_date}
              </span>
            )}

            {/* Delete Task Button */}
            {isEditing && (
              <Button
                onClick={handleDelete}
                color='error'
                size='sm'
              >
                <FaTrash />
              </Button>
            )}

            {/* Completion Toggle */}
            <Button
              onClick={handleComplete}
              disabled={isEditing}
              color={task.completed ? 'success' : 'info'}
              size='sm'
            >
              {task.completed ? (
                <FaCalendarCheck/>
              ) : (
                <FaCalendarXmark/>
              )}
            </Button>
          </div>
        </div>
      </div>
    </GradientBorderWrapper>
  );
}