import { invoke } from "@tauri-apps/api/core";
import { useState, useEffect } from "react";
import { Header } from "./components/layout/Header";
import { TaskCard } from "./components/features/TaskCard";
import { Task, TaskCategory, TaskGenre } from "./types";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { FaSpinner } from "react-icons/fa6";
import "./App.css";

function App() {
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [genres, setGenres] = useState<TaskGenre[]>([]);
  const [tasks, setTasks] = useState<Task[]>([])
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterGenre, setFilterGenre] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  useEffect(() => {
    try {
      setIsFetching(true);
      getAllTasks();
      getAllCategories();
      getAllGenres();
    } catch(e) {
      console.error(e)
    } finally {
      setIsFetching(false);
    }
  }, [])

  async function getAllTasks() {
    const tasksFetch = await invoke("get_all_tasks");
    if (!tasksFetch) {
      console.warn("No task fetched!");
      return;
    }

    setTasks(tasksFetch as Task[]);
  }

  async function getAllCategories() {
    const categoriesFetch = await invoke("get_all_categories");
    if (!categoriesFetch) {
      console.warn("No categories fetched!");
      return;
    }

    setCategories(categoriesFetch as TaskCategory[]);
  }

  async function getAllGenres() {
    const genresFetch = await invoke("get_all_genres");
    if (!genresFetch) {
      console.warn("No genres fetched!");
      return;
    }

    setGenres(genresFetch as TaskGenre[]);
  }

  const createTask = async () => {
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

  // Filter and sort tasks
  const getFilteredTasks = () => {
    let filtered = [...tasks];

    // Filter by status
    if (filterStatus === "completed") {
      filtered = filtered.filter(task => task.completed);
    } else if (filterStatus === "incomplete") {
      filtered = filtered.filter(task => !task.completed);
    }

    // Filter by category
    if (filterCategory !== "all") {
      filtered = filtered.filter(task => 
        task.category?.id.toString() === filterCategory
      );
    }

    // Filter by genre
    if (filterGenre !== "all") {
      filtered = filtered.filter(task => 
        task.genre?.id.toString() === filterGenre
      );
    }

    // Sort by due_datetime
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
              setTasks={setTasks}
              categories={categories}
              genres={genres}
            />
          ))
        )}
      </div>

      {/* Categories Modal */}
      {isCategoriesModalOpen && (
        <CategoriesModal
          categories={categories}
          onCategoriesChange={getAllCategories}
          hideModal={() => setIsCategoriesModalOpen(false)}
        />
      )}

      {/* Genres Modal */}
      {isGenresModalOpen && (
        <GenresModal
          genres={genres}
          onGenresChange={getAllGenres}
          hideModal={() => setIsGenresModalOpen(false)}
        />
      )}
    </main>
  );
}

export default App;
