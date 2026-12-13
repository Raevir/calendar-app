// The new task form: the edit form on a draft (DataContext's `createTask`), with an image picker.
// Nothing is saved until Create; closing it leaves nothing behind.
import { useEffect, useState } from "react";
import { backgroundUrl } from "../../api/images";
import { useData } from "../../contexts/DataContext";
import { NewTaskDraft } from "../../types/filterTypes";
import { ImageCropperModal } from "../input/ImageCropperModal";
import PortalModal from "../layout/PortalModal";
import { TaskEditModal } from "./TaskEditModal";

export function NewTaskModal() {
  const { newTaskDraft } = useData();
  // Its own component, so the picked image goes with the form when it closes.
  return newTaskDraft ? <NewTaskForm draft={newTaskDraft} /> : null;
}

function NewTaskForm({ draft }: { draft: NewTaskDraft }) {
  const { categories, genres, now, saveNewTask, closeNewTask } = useData();
  const [image, setImage] = useState<string | null>(draft.pickedImage ?? null);
  // A copy's background, its source's
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  useEffect(() => {
    if (!draft.background_image) return;
    let cancelled = false;
    // Only a preview: without it, the image is still copied.
    backgroundUrl(draft.background_image).then(url => { if (!cancelled) setCurrentImage(url); }, console.error);
    return () => { cancelled = true; };
  }, [draft.background_image]);

  return (
    <>
      <PortalModal>
        <TaskEditModal
          mode="create"
          task={draft}
          categories={categories}
          genres={genres}
          now={now}
          pendingImage={image}
          currentImage={currentImage}
          isImagePickerOpen={isPickerOpen}
          onPickImage={() => setIsPickerOpen(true)}
          onSave={values => saveNewTask(values, image)}
          onCancel={closeNewTask}
        />
      </PortalModal>

      {isPickerOpen && (
        <PortalModal>
          <ImageCropperModal
            hideModal={() => setIsPickerOpen(false)}
            task={draft}
            savedCroppedImage={image}
            setSavedCroppedImage={setImage}
          />
        </PortalModal>
      )}
    </>
  );
}
