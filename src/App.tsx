import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { Header } from "./components/layout/Header";
import { TaskCard } from "./components/features/TaskCard";
import { Task } from "./types/taskTypes";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { useData } from "./contexts/DataContext";
import { FaSpinner } from "react-icons/fa6";

import "./App.css";

function App() {
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);

  const { tasks, setTasks, isLoading } = useData();

  async function createTask() {
    const newTask = {
      title: "New Task",
      due_datetime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    };
  
    try {
      const createdTask = await invoke<Task>("create_task", { dto: newTask });
      
      setTasks(prevTasks => [...prevTasks, createdTask]);
    } catch (error) {
      console.error("Failed to create task:", error);
    }
  };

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
