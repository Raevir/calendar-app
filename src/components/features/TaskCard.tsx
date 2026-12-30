import { useEffect, useRef, useState } from 'react';
import * as tasksApi from "../../api/tasks";
import { backgroundUrl } from "../../api/images";
import { useData } from "../../contexts/DataContext";
import { useToast } from "../../contexts/ToastContext";
import { isPressing } from "../../lib/due";
import { toApi } from "../../lib/time";
import { describeError } from "../../api/errors";
import { useResumeCount } from "../../lib/resume";
import { framedFloor, isTouch, track, urgentFloor } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import { useNearViewport } from "../../lib/useNearViewport";
import { Task } from "../../types/taskTypes";
import { FilterState } from "../../types/filterTypes";
import { ImageCropperModal } from "../input/ImageCropperModal";
import PortalModal from "../layout/PortalModal";
import { TaskEditModal, TaskEditValues } from "./TaskEditModal";
import { TaskCardView } from "./TaskCardView";

interface TaskCardProps {
  initialTask: Task;
  readOnly?: boolean;
}

/** How long a card takes to fade out after it is completed. */
const LEAVE_MS = 200;
/** On touch screens, how long a card that no longer matches the filter stays before leaving. */
const TOUCH_LEAVE_DELAY_MS = 2000;
/** Signed background URLs last a day (api/images.ts); a new one is asked for well before. */
const BACKGROUND_RENEW_MS = 12 * 60 * 60 * 1000;

/** Long titles cut short, so a toast stays on one or two lines. */
const shorten = (text: string, max = 40) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/**
 * Backgrounds that have finished loading, by path, with when their URL was signed. Shared by all
 * cards: a card made again (switching to Upcoming and back, a refetch) shows its image at once
 * instead of loading and fading it in again.
 */
const loadedBackgrounds = new Map<string, { url: string; at: number }>();

/** Resolves once the image has downloaded, so a failed load can be told apart and retried. */
function preloadImage(url: string): Promise<string> {
  return track(new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  }));
}

/** Whether a task still belongs in the list under the current completion filter. */
function matchesCompletionFilter(task: Task, filters: FilterState) {
  if (filters.completed === 'incompleted') return !task.completed_datetime;
  if (filters.completed === 'completed') return !!task.completed_datetime;
  return true;
}

export function TaskCard({
  initialTask,
  readOnly = false,
}: TaskCardProps) {
  const [task, setTask] = useState(initialTask);
  const [isEditing, setIsEditing] = useState(false);
  const [backgroundImage, setBackgroundImage] = useState<string | null>(
    () => (initialTask.background_image && loadedBackgrounds.get(initialTask.background_image)?.url) || null,
  );
  // An image picked in the edit dialog, saved together with the task
  const [savedCroppedImage, setSavedCroppedImage] = useState<string | null>(null);
  const savedCroppedImageRef = useRef(savedCroppedImage);
  savedCroppedImageRef.current = savedCroppedImage;
  const [isImageCropperModalOpen, setIsImageCropperModalOpen] = useState(false);
  // True when the image picker was opened from the card, not from the edit dialog
  const [isQuickImageChange, setIsQuickImageChange] = useState(false);
  // Marked done or not done on this card, so it may have stopped matching the filter. (A completed
  // card brought back with Ctrl+Z hasn't been, and stays.)
  const [changedHere, setChangedHere] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isSavingImage, setIsSavingImage] = useState(false);

  const { categories, genres, setTasks, now, filters, removeFromView, holdInView, undoComplete, duplicateTask } = useData();
  const { showToast } = useToast();
  const resumeCount = useResumeCount();
  const cardRef = useRef<HTMLDivElement>(null);
  // Backgrounds load once their card is near the screen, so the ones in view come first.
  const isNearViewport = useNearViewport(cardRef);

  // Take in the list's newer copy, e.g. refetched after a change on another device.
  // An undone completion (from the toast) arrives this way too: the card then stays.
  useEffect(() => { setTask(initialTask); }, [initialTask]);

  const updateLocalTask = (updated: Task) => {
    setTask(updated);
    setTasks(all => all.map(t => (t.id === updated.id ? updated : t)));
  };

  /** Saves the edit form. Returns false if saving failed, so the form stays open. */
  const handleSave = async (values: TaskEditValues): Promise<boolean> => {
    try {
      const updatedTask = await tasksApi.updateTask(task.id, {
        ...values,
        background_image: savedCroppedImage ?? null,
      });

      updateLocalTask(updatedTask);
      setIsEditing(false);
      return true;
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
      return false;
    }
  };

  const handleDelete = async () => {
    try {
      if (!confirm(`Are you sure you want to delete the task: ${task.title}?`)) {
        return;
      }

      await tasksApi.deleteTask(task.id);

      setTasks(all => all.filter(t => t.id !== task.id));

      showToast('Task deleted', { type: 'success' });
      setIsEditing(false);
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };

  const handleCancel = () => {
    setSavedCroppedImage(null); // drop an image picked but not saved
    setIsEditing(false);
  };

  // The copy opens in the new task form, in place of this one; this task stays as it was saved.
  const handleDuplicate = (copy: Task) => {
    duplicateTask(copy, savedCroppedImage);
    handleCancel();
  };

  const handleComplete = async () => {
    if (isCompleting) return;
    setIsCompleting(true);
    try {
      const newCompletedValue = task.completed_datetime ? null : toApi(new Date());
      const updatedTask = await tasksApi.completeTask(task.id, newCompletedValue);
      updateLocalTask(updatedTask);
      setChangedHere(true);

      // Undoing shows on the card itself; completing may take the card away, so it can be undone here.
      if (newCompletedValue) {
        showToast(`Completed “${shorten(updatedTask.title.trim() || 'Untitled')}”`, {
          type: 'success',
          action: { label: 'Undo', onClick: () => undoComplete(updatedTask) },
        });
      }
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    } finally {
      setIsCompleting(false);
    }
  };

  // A card that no longer matches the filter stays while the pointer is on it (or its dialogs are
  // open), then fades out and is taken out of the list (Ctrl+Z brings it back).
  const isOutdated = changedHere && !matchesCompletionFilter(task, filters);
  const mayLeave = isOutdated && !isCompleting && !isEditing && !isImageCropperModalOpen;

  // Until then, a refetched list (which no longer has it) doesn't take it away.
  useEffect(() => (isOutdated ? holdInView(task.id) : undefined), [isOutdated, task.id]);

  useEffect(() => {
    const card = cardRef.current;
    if (!mayLeave || !card) return;
    const leave = () => setIsLeaving(true);
    // Back to staying, also halfway through the fade, e.g. when the completion is undone.
    const stay = () => setIsLeaving(false);

    // Touch screens have no pointer to move away, so the card leaves after a moment instead,
    // leaving time to tap Undo.
    if (isTouch()) {
      const timer = setTimeout(leave, TOUCH_LEAVE_DELAY_MS);
      return () => { clearTimeout(timer); stay(); };
    }
    // The pointer may have left already, while the change was being saved.
    if (!card.matches(':hover')) {
      leave();
      return stay;
    }
    card.addEventListener('mouseleave', leave);
    return () => { card.removeEventListener('mouseleave', leave); stay(); };
  }, [mayLeave]);

  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(() => removeFromView(task), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [isLeaving]);

  // Image picked from the card's image button: saved straight away.
  const saveQuickImage = async (image: string) => {
    setIsSavingImage(true);
    try {
      const updatedTask = await tasksApi.updateTask(task.id, { background_image: image });
      updateLocalTask(updatedTask);
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    } finally {
      setSavedCroppedImage(null);
      setIsSavingImage(false);
    }
  };

  const openImagePicker = (fromCard: boolean) => {
    setIsQuickImageChange(fromCard);
    setIsImageCropperModalOpen(true);
  };

  const closeImagePicker = (applied: boolean) => {
    setIsImageCropperModalOpen(false);
    // Read through the ref: the picker may call this from a handler created when it opened.
    const image = savedCroppedImageRef.current;
    if (isQuickImageChange && applied && image) saveQuickImage(image);
  };

  // Load the background image (a signed URL, since the bucket is private) when it changes, and
  // again when the app comes back if it hadn't loaded (cut off when the app was put away) or its
  // URL is about to expire. The image shown stays until the new one has fully loaded.
  useEffect(() => {
    const path = task.background_image;
    if (!path || !isNearViewport) return;
    const loaded = loadedBackgrounds.get(path);
    if (loaded && Date.now() - loaded.at < BACKGROUND_RENEW_MS) {
      setBackgroundImage(loaded.url);
      return;
    }

    let cancelled = false;
    backgroundUrl(path)
      .then(preloadImage)
      .then(url => {
        if (cancelled) return;
        loadedBackgrounds.set(path, { url, at: Date.now() });
        setBackgroundImage(url);
      })
      .catch(error => {
        // Failing while hidden or offline is expected: it is retried on coming back.
        if (!cancelled && document.visibilityState === 'visible' && navigator.onLine) {
          showToast(describeError(error), { type: 'error' });
        }
      });

    return () => { cancelled = true; };
  }, [task.background_image, resumeCount, isNearViewport]);

  const currentImage = task.background_image ? backgroundImage : null;
  // Until it has loaded, the background's blurred preview; none for a picked image, already at hand.
  const placeholderUrl = task.background_image && !savedCroppedImage ? thumbHashUrl(task.background_thumbhash) : null;

  return (
    <div
      ref={cardRef}
      {...framedFloor(7)}
      {...(isPressing(task, now) && urgentFloor(`${task.id} ${task.due_datetime}`))}
      className="transition-[opacity,transform] ease-out"
      style={{
        transitionDuration: `${LEAVE_MS}ms`,
        opacity: isLeaving ? 0 : 1,
        transform: isLeaving ? 'scale(0.95)' : undefined,
      }}
    >
      <TaskCardView
        task={task}
        now={now}
        imageUrl={savedCroppedImage ?? currentImage}
        placeholderUrl={placeholderUrl}
        badge={readOnly ? 'Upcoming' : undefined}
        actions={readOnly ? undefined : {
          onEdit: () => setIsEditing(true),
          onChangeImage: () => openImagePicker(true),
          onToggleComplete: handleComplete,
          completing: isCompleting,
          savingImage: isSavingImage,
        }}
      />

      {isEditing && (
        <PortalModal>
          <TaskEditModal
            task={task}
            categories={categories}
            genres={genres}
            now={now}
            pendingImage={savedCroppedImage}
            currentImage={currentImage}
            isImagePickerOpen={isImageCropperModalOpen}
            onPickImage={() => openImagePicker(false)}
            onSave={handleSave}
            onCancel={handleCancel}
            onDelete={handleDelete}
            onDuplicate={handleDuplicate}
          />
        </PortalModal>
      )}

      {isImageCropperModalOpen && (
        <PortalModal>
          <ImageCropperModal
            hideModal={closeImagePicker}
            task={task}
            savedCroppedImage={savedCroppedImage}
            setSavedCroppedImage={setSavedCroppedImage}
          />
        </PortalModal>
      )}
    </div>
  );
}
