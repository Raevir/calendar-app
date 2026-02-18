import { invoke } from "@tauri-apps/api/core";
import { useState, useEffect } from "react";
import { Header } from "./components/layout/Header";
import { TaskCard } from "./components/features/TaskCard";
import { Task } from "./types/taskTypes";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { useData } from "./contexts/DataContext";
import { useFilters } from "./contexts/FilterContext";
import { FaSpinner } from "react-icons/fa6";
import "./App.css";

function App() {
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);

  const { tasks, setTasks } = useData();
  const { filterState } = useFilters();

  useEffect(() => {
    try {
      setIsFetching(true);
    } catch(e) {
      console.error(e)
    } finally {
      setIsFetching(false);
    }
  }, [])

  async function createTask() {
    const newTask = {
      title: "New Task",
      due_datetime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    };
  
    try {
      const createdTask = await invoke<Task>("create_task", { dto: newTask });
      
      setTasks(prevTasks => [...prevTasks, createdTask]);
    } catch (error) {
      console.error("Failed to create task:", error);
    }
  };

  const getFilteredTasks = () => {
    let filtered = [...tasks];

    if (filterState.status === "completed") {
      filtered = filtered.filter(task => task.completed);
    } else if (filterState.status === "incomplete") {
      filtered = filtered.filter(task => !task.completed);
    }

    if (filterState.category !== "all") {
      filtered = filtered.filter(task => 
        task.category?.id.toString() === filterState.category
      );
    }

    if (filterState.genre !== "all") {
      filtered = filtered.filter(task => 
        task.genre?.id.toString() === filterState.genre
      );
    }

    filtered.sort((a, b) => {
      if (!a.due_datetime && !b.due_datetime) return 0;
      if (!a.due_datetime) return 1;
      if (!b.due_datetime) return -1;

      const dateA = new Date(a.due_datetime).getTime();
      const dateB = new Date(b.due_datetime).getTime();
      
      return dateA - dateB;
    });

    return filtered;
  };

  const filteredTasks = getFilteredTasks();

  return (
    <main className="min-h-screen space-y-6">
      <Header
        onCreateTask={() => createTask()}
        showGenresModal={() => setIsGenresModalOpen(true)}
        showCategoriesModal={() => setIsCategoriesModalOpen(true)}
      />
      {/* Tasks Grid */}
      <div className="flex flex-wrap justify-center my-4 gap-4">
        {isFetching ? (
          <FaSpinner className='w-8 h-8 text-white animate-spin' />
        ) : (
          filteredTasks.map(task => (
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
