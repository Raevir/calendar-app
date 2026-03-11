import { invoke } from "@tauri-apps/api/core";
import { useData } from "../../contexts/DataContext";
import { toLocal, formatDisplay, getRelativeTime } from "../../lib/time";
import { useState, useEffect } from 'react';
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { Task } from "../../types/taskTypes";
import { Button } from '../ui/Button';
import { GlassBackground } from "../ui/GlassBackground";
import DurationInput from '../input/DurationInput';
import { RAINBOW_COLOR_GRADIENT, WARNING_COLOR_GRADIENT } from "../../lib/colors";
import { useToast } from "../../contexts/ToastContext";
import { ImageCropperModal } from "../input/ImageCropperModal";
import PortalModal from "../layout/PortalModal";
import { convertFileSrc } from '@tauri-apps/api/core'
import {
  FaPenToSquare,
  FaSquarePen,
  FaClock,
  FaCalendar,
  FaCalendarCheck, 
  FaCalendarXmark,
  FaTrash,
  FaPencil,
  FaImage
} from 'react-icons/fa6';

interface TaskCardProps {
  initialTask: Task
}

export function TaskCard({
  initialTask
}: TaskCardProps) {
  const [task, setTask] = useState(initialTask);
  const [isEditing, setIsEditing] = useState(false);
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null)
  const [savedCroppedImage, setSavedCroppedImage] = useState<string | null>(null);
  const [isImageCropperModalOpen, setIsImageCropperModalOpen] = useState(false)
  const [dateDisplayMode, setDateDisplayMode] = useState<'datetime' | 'relative'>('relative');
  const [dueDate, setDueDate] = useState(task.due_datetime ? toLocal(task.due_datetime) : '');
  const [recurrenceDate, setRecurrenceDate] = useState(task.recurrence_datetime ? toLocal(task.recurrence_datetime) : '');
  const [currentPage, setCurrentPage] = useState(1);

  const { categories, genres, setTasks, now } = useData();

  const { showToast } = useToast();

  const updateLocalTask = (updated: Task) => {
    setTask(updated);
    setTasks(all => all.map(t => (t.id === updated.id ? updated : t)));
  };

  const validateRecurrenceDatetime = () => {
    if (!task.due_datetime || !task.recurrence_datetime) return;

    const due = new Date(dueDate);
    const rec = new Date(recurrenceDate);

    if (rec <= due) {
      throw new Error("Recurrence date can't be before due time");
    }
  };

  const handleSave = async () => {
    try {
      validateRecurrenceDatetime();

      const updateDto = {
        id: task.id,
        title: task.title,
        description: task.description ?? null,
        due_datetime: dueDate ?? null,
        recurrence_datetime: recurrenceDate ?? null,
        category_id: task.category?.id ?? null,
        genre_id: task.genre?.id ?? null,
        background_image: savedCroppedImage ?? null,
      };

      const updatedTask = await invoke<Task>("update_task", { dto: updateDto });

      updateLocalTask(updatedTask);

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
      const newCompletedValue = task.completed_datetime ? null : new Date();

      const updateDto = {
        id: task.id,
        description: task.description || null,
        completed_datetime: newCompletedValue,
      };

      const updatedTask = await invoke<Task>("update_task", { dto: updateDto });

      updateLocalTask(updatedTask);

      showToast(!newCompletedValue ? 'Task marked as incompleted' : `Task completed at ${newCompletedValue}`, { type: 'success' });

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
  
    return diffDays <= 7;
  };

  useEffect(() => {
    if (!task.background_image) return;

    const loadImage = async () => {
      try {
        const filePath = await invoke<string>("get_image_path", {
          imagePath: task.background_image,
        });

        const safeUrl = convertFileSrc(filePath);

        setBackgroundImage(safeUrl);
      } catch (error) {
        showToast(`Failed to load image: ${error}`, { type: 'error' });
      }
    };

    loadImage();
  }, [task.background_image]);
  
  const hasMissingInfo = !task.category || !task.genre;
  const pastDue = isPastDue(task.due_datetime);

  const needsAttention =
    hasMissingInfo ||
    isPastDue(task.due_datetime) ||
    isDueSoon(task.due_datetime);

  const variant = needsAttention ? "rotate" : "linear";

  const colors = pastDue ? RAINBOW_COLOR_GRADIENT : WARNING_COLOR_GRADIENT

  return (
    <GradientBorderWrapper
      padding="p-[10px]"
      variant={variant}
      colors={colors}
    >
      <div
        className={`flex flex-col relative text-white border border-black bg-gray-950 rounded-lg w-75 h-75`}
        style={{
          backgroundImage: task.background_image
            ? `url("${backgroundImage}")`
            : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      >
        {/* Header */}
        <div className="flex px-4 pt-4 justify-between items-start">
          {isEditing && currentPage === 1 ? (
            <input
              type='text'
              value={task.title}
              onChange={(e) => setTask({ ...task, title: e.target.value })}
              className='bg-gray-800 text-white px-2 py-1 border-2 border-black rounded text-lg font-semibold w-full mr-2'
              placeholder='Add title...'
              onFocus={(e) => e.target.select()}
              autoFocus
            />
          ) : (
            <div
              className="
                inline-block text-2xl font-bold text-white bg-transparent
                [text-shadow:0px_0px_4px_rgba(0,0,0,0.9),0px_0px_6px_rgba(0,0,0,0.8),1px_1px_2px_rgba(0,0,0,0.9),-1px_-1px_2px_rgba(0,0,0,0.9)]
                [-webkit-text-stroke:0.8px_black]
              "
              style={{
              }}
            >
              {task.title}
            </div>
          )}
          {task.genre?.icon && (
            <img
              src={`/icons/${task.genre.icon}`}
              alt={task.genre.name}
              className='w-16 h-16 border-2 border-black rounded object-contain'
            />
          )}
        </div>

        {/* Page 1 INFO */}
        {currentPage === 1 ? (
          <>
            {/* Description */}
            <div className="px-4">
              {isEditing ? (
                <input
                  value={task.description || ''}
                  onChange={(e) => setTask({ ...task, description: e.target.value })}
                  className='bg-gray-800 text-white px-2 py-1 border-2 border-black rounded text-sm mt-2 w-full'
                  placeholder='Add description...'
                  onFocus={(e) => e.target.select()}
                />
              ) : (
                task.description && (
                  <div className='w-fit text-sm px-2 py-1 text-gray-200 bg-black/60 rounded mt-2 line-clamp-3'>
                    {task.description}
                  </div>
                )
              )}
            </div>

            {/* Category & Genre */}
            <div className="flex px-4 flex-col gap-2 mt-auto">
              {/* Category */}
              <div className="flex justify-end w-full gap-2">
                {isEditing ? (
                  <>
                    <span className="text-xs text-gray-200 w-16 p-1 border-2 border-black bg-gray-800 rounded">Category:</span>
                    <select
                      value={task.category?.id || ''}
                      onChange={(e) => {
                        const categoryId = parseInt(e.target.value);
                        const category = categories.find(c => c.id === categoryId);
                        setTask({ ...task, category });
                      }}
                      className="bg-gray-800 text-white text-xs px-2 py-1 border-2 border-black rounded flex-1"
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
                  <GlassBackground
                    as="div"
                    color={task.category?.color}
                    className="text-xs text-white px-2 py-1 rounded-lg"
                  >
                    <span className="outline-black">
                      {task.category?.name || 'Uncategorized'}
                    </span>
                  </GlassBackground>
                )}
              </div>

              {/* Genre */}
              {isEditing && (
                <div className="flex w-full items-center gap-2">
                  <span className="text-xs text-gray-200 w-16 p-1 border-2 border-black bg-gray-800 rounded">Genre:</span>
                  <select
                    value={task.genre?.id || ''}
                    onChange={(e) => {
                      const genreId = parseInt(e.target.value);
                      const genre = genres.find(g => g.id === genreId);
                      setTask({ ...task, genre });
                    }}
                    className="bg-gray-800 text-white text-xs px-2 py-1 border-2 border-black rounded flex-1"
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
          </>
        ) : (
        // Page 2 Recurrence status
          <div className='px-4 ml-auto mt-auto w-fit'>
            <GlassBackground
              as="div"
              color={task.recurrence_datetime ? 'primary' : 'info'}
              className="text-xs text-white px-2 py-1 rounded-lg"
            >
              <span className="outline-black">
                {task.recurrence_datetime ? 'Recurring task' : 'Non-recurring task'}
              </span>
            </GlassBackground>
          </div>
        )}


        {/* Footer */}
        <div className="mt-2 px-4 pt-2 pb-1 rounded-b-lg">
          <div className="flex flex-col gap-2">
            {/* Upper Bar */}
            <div className="grid grid-cols-5 gap-4">
              {/* Display mode toggle */}
              <div className='col-span-1 flex justify-center items-center'>
                <Button
                  onClick={() => setDateDisplayMode(dateDisplayMode === 'datetime' ? 'relative' : 'datetime')}
                  color='transparent'
                  glass
                  size='sm'
                >
                  {dateDisplayMode === 'datetime'
                    ? <FaClock /> 
                    : <FaCalendar />
                  }
                </Button>
              </div>

              {/* Due Date  */}
              {currentPage === 1 ? (
                <div className='col-span-4 flex justify-end items-center'>
                  {isEditing && !task.completed_datetime ? (
                    dateDisplayMode === 'datetime' ? (
                      <input
                        type='datetime-local'
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className='bg-gray-800 border-2 border-black text-white text-xs px-2 py-1 rounded'
                      />
                    ) : (
                      <DurationInput
                        value={dueDate}
                        onChange={(utcString) => setDueDate(utcString)}
                      />
                    )
                  ) : task.completed_datetime ? (
                    <GlassBackground
                      as="div"
                      color="success"
                      className="text-xs text-white px-2 py-1 rounded-lg"
                    >
                      <span className="outline-black">
                        {formatDisplay(task.completed_datetime)}
                      </span>
                    </GlassBackground>
                  ) : task.due_datetime ? (
                    <GlassBackground
                      as="div"
                      color={needsAttention ? 'error' : 'info'}
                      className={`${needsAttention && 'animate-[bounce_1.5s_ease-in-out_infinite]'} text-xs text-white px-2 py-1 rounded-lg`}
                    >
                      <span className="outline-black">
                        {dateDisplayMode === 'datetime' 
                          ? formatDisplay(task.due_datetime)
                          : getRelativeTime(task.due_datetime, now)
                        }
                      </span>
                    </GlassBackground>
                  ) : null}
                </div>
              ) : (
              // Recurrence Date
                <div className='col-span-4 flex justify-end items-center'>
                  {isEditing ? (
                    dateDisplayMode === 'datetime' ? (
                      <input
                        type='datetime-local'
                        value={recurrenceDate}
                        onChange={(e) => setRecurrenceDate(e.target.value)}
                        className='bg-gray-800 border-2 border-black text-white text-xs px-2 py-1 rounded'
                      />
                    ) : (
                      <DurationInput
                        value={recurrenceDate}
                        onChange={(utcString) => setRecurrenceDate(utcString)}
                      />
                    )
                  ) : task.recurrence_datetime ? (
                    <GlassBackground
                      as="div"
                      color='secondary'
                      className='text-xs text-white px-2 py-1 rounded-lg'
                    >
                      <span className="outline-black">
                        {dateDisplayMode === 'datetime' 
                          ? formatDisplay(task.recurrence_datetime)
                          : getRelativeTime(task.recurrence_datetime, now)
                        }
                      </span>
                    </GlassBackground>
                  ) : null}
                </div>
              )}
            </div>

            {/* Lower Bar */}
            <div className="grid grid-cols-5 gap-4">
              {/* Edit Task Button */}
              <div className='col-span-1 flex justify-center items-center'>
                <Button
                  onClick={() => {
                    if (!isEditing) setIsEditing(true);
                    else handleCancel();
                  }}
                  color='transparent'
                  glass
                  size='sm'
                >
                  {isEditing
                    ? <FaSquarePen />
                    : <FaPenToSquare />
                  }
                </Button>
              </div>

              {/* Save Task Button */}
              <div
                className={`flex justify-center items-center col-span-1
                ${isEditing ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
              >
                <Button
                  onClick={handleSave}
                  color='success'
                  glass
                  size='sm'
                >
                  <FaPencil />
                </Button>
              </div>

              {/* Background Image Button */}
              <div
                className={`flex justify-center items-center col-span-1
                ${isEditing ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
              >
                <Button
                  onClick={() => setIsImageCropperModalOpen(true)}
                  color='info'
                  glass
                  size='sm'
                >
                  <FaImage />
                </Button>
              </div>

              {/* Delete Task Button */}
              <div
                className={`flex justify-center items-center col-span-1
                ${isEditing ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
              >
                <Button
                  onClick={handleDelete}
                  color='error'
                  glass
                  size='sm'
                >
                  <FaTrash />
                </Button>
              </div>

              {/* Completion Toggle */}
              <div className='col-span-1 flex justify-center items-center'>
                <Button
                  onClick={handleComplete}
                  color={task.completed_datetime ? 'success' : 'info'}
                  glass
                  size='sm'
                >
                  {task.completed_datetime
                    ? <FaCalendarCheck/>
                    : <FaCalendarXmark/>
                  }
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Pagination Dots */}
        <div className="flex justify-center items-center gap-2 pb-1">
          <Button
            onClick={() => setCurrentPage(1)}
            color={currentPage === 1 ? 'primary' : 'transparent'}
            glass
            className='rounded-full p-1'
          />
          <Button
            onClick={() => setCurrentPage(2)}
            color={currentPage === 2 ? 'primary' : 'transparent'}
            glass
            className='rounded-full p-1'
          />
        </div>

        {/* Image Cropper Modal */}
        {isImageCropperModalOpen && (
          <PortalModal>
            <ImageCropperModal
              hideModal={() => setIsImageCropperModalOpen(false)}
              task={task}
              savedCroppedImage={savedCroppedImage}
              setSavedCroppedImage={setSavedCroppedImage}
            />
          </PortalModal>
        )}
      </div>
    </GradientBorderWrapper>
  );
}