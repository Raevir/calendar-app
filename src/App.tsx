import { invoke } from "@tauri-apps/api/core";
import { enable, isEnabled, disable } from "@tauri-apps/plugin-autostart"
import { useEffect, useState } from "react";
import { Header } from "./components/layout/Header";
import { TaskCard } from "./components/features/TaskCard";
import { Task } from "./types/taskTypes";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { useData } from "./contexts/DataContext";
import { FaSpinner } from "react-icons/fa6";
import { useToast } from "./contexts/ToastContext";

import "./App.css";

function App() {
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);

  const { tasks, setTasks, filters, isLoading } = useData();
  const { showToast } = useToast();

  async function createTask() {
    const newTask = {
      title: "Task",
      due_datetime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      category_id: filters.category_ids?.[0] ?? null,
      genre_id: filters.genre_ids?.[0] ?? null,
    };
  
    try {
      const createdTask = await invoke<Task>("create_task", { dto: newTask });
      
      setTasks(prevTasks => [createdTask, ...prevTasks]);
      showToast('Task created successfully', { type: 'success' });
    } catch (error) {
      showToast(`Failed to create task: ${error}`, { type: 'error' });
    }
  };

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        try {
          await enable();
          showToast('Autostart enabled successfully', { type: 'success' });
        } catch (error) {
          showToast(`Failed to enable autostart: ${error}`, { type: 'error' });
        }
      }

      else if (e.ctrlKey && e.key === '2') {
        e.preventDefault();
        e.stopPropagation();
        try {
          const enabled = await isEnabled();
          showToast(`Autostart status: ${enabled ? 'Enabled': 'Disabled'}`);
        } catch (error) {
          showToast(`Failed to check autostart status: ${error}`, { type: 'error' });
        }
      }

      else if (e.ctrlKey && e.key === '3') {
        e.preventDefault();
        e.stopPropagation();
        try {
          await disable();
          showToast('Autostart disabled successfully', { type: 'success' });
        } catch (error) {
          showToast(`Failed to disable autostart ${error}`, { type: 'error' });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  return (
    <main className="min-h-screen space-y-6">
      <Header
        onCreateTask={() => createTask()}
        showGenresModal={() => setIsGenresModalOpen(true)}
        showCategoriesModal={() => setIsCategoriesModalOpen(true)}
      />

      {/* Tasks Grid */}
      <div className="flex flex-wrap justify-center my-4 gap-4">
        {isLoading ? (
          <FaSpinner className='w-8 h-8 text-white animate-spin' />
        ) : (
          tasks.map(task => (
            <TaskCard
              key={task.id}
              initialTask={task}
            />
          ))
        )}
      </div>

      {/* Categories Modal */}
      {isCategoriesModalOpen && (
        <CategoriesModal
          hideModal={() => setIsCategoriesModalOpen(false)}
        />
      )}

      {/* Genres Modal */}
      {isGenresModalOpen && (
        <GenresModal
          hideModal={() => setIsGenresModalOpen(false)}
        />
      )}
    </main>
  );
}

export default App;
