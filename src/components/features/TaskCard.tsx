import { invoke } from "@tauri-apps/api/core";
import { useData } from "../../contexts/DataContext";
import { toLocal, formatDisplay, getRelativeTime, dateTimeStatusString } from "../../lib/time";
import { capitalizeFirstLetter } from "../../lib/stringFormat";
import { parseColors, RAINBOW_COLOR_GRADIENT, SELECTED_COLOR_GRADIENT, WARNING_COLOR_GRADIENT } from "../../lib/colors";
import { useState, useEffect } from 'react';
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { Task } from "../../types/taskTypes";
import { Button } from '../ui/Button';
import { GlassBackground } from "../ui/GlassBackground";
import { useToast } from "../../contexts/ToastContext";
import { ImageCropperModal } from "../input/ImageCropperModal";
import { convertFileSrc } from '@tauri-apps/api/core'
import PortalModal from "../layout/PortalModal";
import DurationInput from '../input/DurationInput';
import { 
  TbCalendarPlus,
  TbCalendarDue,
  TbCalendarCheck,
  TbCalendarRepeat,
} from "react-icons/tb";
import {
  FaPenToSquare,
  FaSquarePen,
  FaClock,
  FaCalendar,
  FaCalendarXmark,
  FaCalendarCheck, 
  FaTrash,
  FaPencil,
  FaImage,
  FaXmark,
} from 'react-icons/fa6';

interface TaskCardProps {
  initialTask: Task;
  isSelected?: boolean;
  onSelect?: (task: Task) => void;
  onUnselect?: () => void;
  readOnly?: boolean;
}

export function TaskCard({
  initialTask,
  isSelected,
  onSelect,
  onUnselect,
  readOnly = false,
}: TaskCardProps) {
  const [task, setTask] = useState(initialTask);
  const [isEditing, setIsEditing] = useState(false);
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null)
  const [savedCroppedImage, setSavedCroppedImage] = useState<string | null>(null);
  const [isImageCropperModalOpen, setIsImageCropperModalOpen] = useState(false)
  const [dueDate, setDueDate] = useState(task.due_datetime ? toLocal(task.due_datetime) : '');
  const [createdDate, setCreatedDate] = useState(task.created_at ? toLocal(task.created_at) : '');
  const [currentPage, setCurrentPage] = useState(1);
  const [displayDue, setDisplayDue] = useState<boolean>(true);

  const { categories, genres, setTasks, now } = useData();

  const { showToast } = useToast();

  const updateLocalTask = (updated: Task) => {
    setTask(updated);
    setTasks(all => all.map(t => (t.id === updated.id ? updated : t)));
  };

  const deleteLocalTask = () => {
    setTasks(allTasks => {
      return allTasks.filter(t => t.id !== task.id);
    });
  };

  const handleSave = async () => {
    try {
      const updateDto = {
        id: task.id,
        title: task.title,
        description: task.description ?? null,
        due_datetime: dueDate ?? null,
        created_at: createdDate ?? null,
        recurrence_type: task.recurrence_type ?? null,
        recurrence_value: task.recurrence_value ?? null,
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

      deleteLocalTask();

      showToast('Task deleted successfully', { type: 'success' });
      setIsEditing(false);
    } catch (error) {
      showToast(`Failed to delete task: ${error}`, { type: 'error', persistent: true });
    }
  };

  const handleCancel = () => {
    setTask(initialTask);
    setIsEditing(false);
  };

  const handleComplete = async () => {
    try {
      const newCompletedValue = task.completed_datetime ? null : new Date();
      const updateDto = {
        id: task.id,
        completed_datetime: newCompletedValue,
      };

      const updatedTask = await invoke<Task>("complete_task", { dto: updateDto });
      updateLocalTask(updatedTask);

      showToast(!newCompletedValue ? 'Task marked as incompleted' : `Task completed at ${newCompletedValue}`, { type: 'success' });

    } catch (error) {
      showToast(`Failed to toggle task completion: ${error}`, { type: 'error', persistent: true });
    }
  };

  const isPastDue = () => {
    if (!task.due_datetime || task.completed_datetime) return false;
    return new Date(task.due_datetime) < new Date();
  };

  const isSoonDue = () => {
    if (!task.due_datetime || task.completed_datetime) return false;
    const now = new Date();
    const due = new Date(task.due_datetime);
  
    if (due < now) return false;
  
    const diffMs = due.getTime() - now.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
  
    return diffDays <= 3;
  };

  const hasMissingInfo = !task.category || !task.genre;
  const pastDue = isPastDue();
  const soonDue = isSoonDue();
  const taskCompleted = !!task.completed_datetime;
  const needsAttention = hasMissingInfo || pastDue || soonDue;

  const [dateDisplayMode, setDateDisplayMode] = useState<'datetime' | 'relative'>(() =>
    needsAttention ? 'relative' : 'datetime'
  );

  const handleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isTyping = target.tagName === 'INPUT' ||
                     target.tagName === 'TEXTAREA' ||
                     target.isContentEditable;

    if (isTyping) return;

    if (e.shiftKey) {
      e.preventDefault();

      if (isSelected && onUnselect) {
        onUnselect();
      } else if (!isSelected && onSelect) {
        onSelect(task);
      }
    }
  };

  // Load background image from backend when it changes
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

  const variant = needsAttention ? "rotate" : "linear";

  const colors = isSelected ? SELECTED_COLOR_GRADIENT :
    needsAttention ? RAINBOW_COLOR_GRADIENT :
    task.genre ? parseColors(task.genre.colors) :
    WARNING_COLOR_GRADIENT

  return (
    <GradientBorderWrapper
      padding="p-[10px]"
      variant={variant}
      colors={colors}
    >
      <div
        className={`flex flex-col relative text-white border border-black bg-gray-950 rounded-lg w-75 h-75`}
        onClick={handleClick}
        style={{
          backgroundImage: savedCroppedImage
            ? `url("${savedCroppedImage}")`
            : task.background_image
            ? `url("${backgroundImage}")`
            : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      >
        {/* Header */}
        <div className="flex px-4 pt-4 justify-between items-center gap-4">
          {isEditing && currentPage === 1 ? (
            <input
              type='text'
              value={task.title}
              onChange={(e) => setTask({ ...task, title: e.target.value })}
              className='bg-gray-800 text-white px-2 py-1 border-2 border-black rounded text-lg font-semibold w-full mr-2'
              placeholder='Add title...'
            />
          ) : (
            <div
              className="
                line-clamp-3 text-2xl font-bold text-white bg-transparent
                [text-shadow:0px_0px_4px_rgba(0,0,0,0.9),0px_0px_6px_rgba(0,0,0,0.8),1px_1px_2px_rgba(0,0,0,0.9),-1px_-1px_2px_rgba(0,0,0,0.9)]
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

        {/* Main Content */}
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

            {/* Category & Genre & Recurrence Status */}
            <div className="flex px-4 flex-col gap-2 mt-auto">
              {/* Recurrence Status */}
              {(!isEditing && task.recurrence_type) && (
                <GlassBackground
                  as="div"
                  color={task.recurrence_type ? 'primary' : 'info'}
                  className="text-white rounded-lg w-fit ml-auto"
                >
                  <span className="text-[20px] px-1.5 py-0.5 outline-black block">
                    <TbCalendarRepeat />
                  </span>
                </GlassBackground>
              )}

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
          <div className="flex flex-col gap-2 px-4 mt-auto">
            {/* Recurrence Status */}
            {(!isEditing && task.recurrence_type) && (
              <GlassBackground
                as="div"
                color={task.recurrence_type ? 'primary' : 'info'}
                className="text-white rounded-lg w-fit ml-auto"
              >
                <span className="text-[20px] px-1.5 py-0.5 outline-black block">
                  <TbCalendarRepeat />
                </span>
              </GlassBackground>
            )}

            {/* Recurrence type/value */}
            {isEditing ? (
              <div className="grid grid-cols-2 gap-1">
                <select
                  value={task.recurrence_type}
                  onChange={(e) => setTask({ ...task, recurrence_type: e.target.value})}
                  className="col-span-1 bg-gray-800 text-white h-8 text-xs px-2 py-1 border-2 border-black rounded flex-1"
                >
                  <option value="">None</option>
                  <option value="month">Monthly</option>
                  <option value="days">Days</option>
                </select>

                <input
                  value={task.recurrence_value}
                  onChange={(e) => {
                    setTask({ ...task, recurrence_value: parseInt(e.target.value)})
                  }}
                  type='number'
                  className='col-span-1 bg-gray-800 text-white h-8 px-2 py-1 border-2 border-black rounded text-sm w-full'
                  max={task.recurrence_type === 'month' ? 31 : undefined}
                />
              </div>
            ) : task.recurrence_type && task.recurrence_value ? (
              <GlassBackground
                as="div"
                color='secondary'
                className='ml-auto w-fit text-xs col-span-2 px-2 py-1 rounded-lg'
              >
                <span className="outline-black">
                  {capitalizeFirstLetter(task.recurrence_type)}: {task.recurrence_value}
                </span>
              </GlassBackground>
            ) : null}
          </div>
        )}

        {/* Footer */}
        <div className="mt-2 px-4 pt-2 pb-1 rounded-b-lg">
          <div className="flex flex-col gap-2">
            {/* Upper Bar */}
              <div className="grid grid-cols-5 gap-4">
              {/* Datetime Toggle */}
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
              
              {/* Indicator */}
              <div className='col-span-1 flex justify-center items-center'>
                <GlassBackground
                  color='transparent'
                >
                  <div className="text-[20px] px-1.5 py-0.5 outline-black">
                    {currentPage !== 1 ? <TbCalendarPlus />
                     : displayDue || isEditing ? <TbCalendarDue />
                     : <TbCalendarCheck />
                    }
                  </div>
                </GlassBackground>
              </div>

              {/* Due/Completed Datetime */}
              <div className='col-span-3 flex justify-end items-center'>
                {currentPage === 1 ? (
                  isEditing ? (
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
                  ) : !displayDue && taskCompleted ? (
                    <Button
                      onClick={() => setDisplayDue(true)}
                      color="success"
                      glass
                      className="text-xs text-white px-2 py-1 rounded-lg"
                    >
                      {dateDisplayMode === 'datetime' 
                        ? formatDisplay(task.completed_datetime!)
                        : `${getRelativeTime(task.completed_datetime!, now)} ${dateTimeStatusString(task.completed_datetime!, now)}`
                      }
                    </Button>
                  ) : task.due_datetime ? (
                    <Button
                      onClick={() => setDisplayDue(false)}
                      disabled={!task.completed_datetime}
                      color={pastDue ? 'error' : soonDue ? 'warning' : 'info'}
                      glass
                      className={`${(pastDue || soonDue) && 'animate-[bounce_1.5s_ease-in-out_infinite]'} text-xs text-white px-2 py-1 rounded-lg disabled:opacity-100`}
                    >
                      {dateDisplayMode === 'datetime' 
                        ? formatDisplay(task.due_datetime)
                        : `${getRelativeTime(task.due_datetime, now)} ${dateTimeStatusString(task.due_datetime, now)}`
                      }
                    </Button>
                  ) : null
                ) : (
                  isEditing ? (
                    dateDisplayMode === 'datetime' ? (
                      <input
                        type='datetime-local'
                        value={createdDate}
                        onChange={(e) => setCreatedDate(e.target.value)}
                        className='bg-gray-800 border-2 border-black text-white text-xs px-2 py-1 rounded'
                      />
                    ) : (
                      <DurationInput
                        value={createdDate}
                        onChange={(utcString) => setCreatedDate(utcString)}
                      />
                    )
                  ) : (
                    <GlassBackground
                      color="info"
                      className="text-xs text-white px-2 py-1 rounded-lg"
                    >
                      {dateDisplayMode === 'datetime' 
                        ? formatDisplay(task.created_at)
                        : `${getRelativeTime(task.created_at!, now)} ${dateTimeStatusString(task.created_at!, now)}`
                      }
                    </GlassBackground>
                  )
                )}
              </div>
            </div>

            {/* Lower Bar */}
            {readOnly ? (
              <div className="flex justify-center items-center h-8">
                <GlassBackground
                  color='secondary'
                  className="text-xs text-white px-2 py-1 rounded-lg"
                >
                  <span className="outline-black">Upcoming</span>
                </GlassBackground>
              </div>
            ) : (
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
            )}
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

        {/* Hide Task Button */}
        {!readOnly && (
          <Button
            onClick={deleteLocalTask}
            className="absolute top-0 right-0 p-0 opacity-0 hover:opacity-100"
            color='error'
          >
            <FaXmark className='h-4 w-4' />
          </Button>
        )}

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