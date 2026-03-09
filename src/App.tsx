import { invoke } from "@tauri-apps/api/core";
import { enable, isEnabled, disable } from "@tauri-apps/plugin-autostart"
import { useEffect, useState } from "react";
import { Header } from "./components/layout/Header";
import TaskDisplay from "./components/layout/TaskDisplay";
import { Task } from "./types/taskTypes";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { useData } from "./contexts/DataContext";
import { useToast } from "./contexts/ToastContext";

import "./App.css";

function App() {
  const [taskDisplayMode, setTaskDisplayMode] = useState<'grid' | 'calendar'>('calendar');
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);

  const { setTasks, filters } = useData();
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

  // Keyboard input handler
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
      
      else if (e.key === 'F2') {
        e.preventDefault();
        e.stopPropagation();
        setTaskDisplayMode(taskDisplayMode === 'grid' ? 'calendar' : 'grid');
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [taskDisplayMode]);

  return (
    <div className='min-h-screen'>
      <Header
          onCreateTask={() => createTask()}
          showGenresModal={() => setIsGenresModalOpen(true)}
          showCategoriesModal={() => setIsCategoriesModalOpen(true)}
          taskDisplayMode={taskDisplayMode}
          toggleTaskDisplayMode={() => setTaskDisplayMode(taskDisplayMode === 'grid' ? 'calendar' : 'grid')}
        />

      <main className="mt-8">

        <TaskDisplay
          displayMode={taskDisplayMode}
        />

        {isCategoriesModalOpen && (
          <CategoriesModal
            hideModal={() => setIsCategoriesModalOpen(false)}
          />
        )}

        {isGenresModalOpen && (
          <GenresModal
            hideModal={() => setIsGenresModalOpen(false)}
          />
        )}
      </main>
    </div>
  );
}

export default App;
