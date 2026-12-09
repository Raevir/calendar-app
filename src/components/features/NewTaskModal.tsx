// The new task form: the edit form on a draft (DataContext's `createTask`), with an image picker.
// Nothing is saved until Create; closing it leaves nothing behind.
import { useState } from "react";
import { useData } from "../../contexts/DataContext";
import { Task } from "../../types/taskTypes";
import { ImageCropperModal } from "../input/ImageCropperModal";
import PortalModal from "../layout/PortalModal";
import { TaskEditModal } from "./TaskEditModal";

export function NewTaskModal() {
  const { newTaskDraft } = useData();
  // Its own component, so the picked image goes with the form when it closes.
  return newTaskDraft ? <NewTaskForm draft={newTaskDraft} /> : null;
}

function NewTaskForm({ draft }: { draft: Task }) {
  const { categories, genres, now, saveNewTask, closeNewTask } = useData();
  const [image, setImage] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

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
          currentImage={null}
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
