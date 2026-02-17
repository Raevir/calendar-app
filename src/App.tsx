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

      {/* Compact Filter Bar */}
      <div className="bg-gray-800/50 rounded-lg shadow-sm p-3 mx-4 flex flex-wrap items-center gap-3">
        <select 
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-2 py-1 text-sm border rounded-md bg-gray-800 text-white"
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>

        <select 
          value={filterGenre}
          onChange={(e) => setFilterGenre(e.target.value)}
          className="px-2 py-1 text-sm border rounded-md bg-gray-800 text-white"
        >
          <option value="all">All Genres</option>
          {genres.map(genre => (
            <option key={genre.id} value={genre.id}>{genre.name}</option>
          ))}
        </select>

        <select 
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-2 py-1 text-sm border rounded-md bg-gray-800 text-white"
        >
          <option value="all">All Tasks</option>
          <option value="completed">Completed</option>
          <option value="incomplete">Incomplete</option>
        </select>

        {(filterCategory !== "all" || filterGenre !== "all" || filterStatus !== "all") && (
          <button
            onClick={() => {
              setFilterCategory("all");
              setFilterGenre("all");
              setFilterStatus("all");
            }}
            className="px-2 py-1 text-sm text-red-600 hover:text-red-800"
          >
            Clear
          </button>
        )}

        <span className="text-sm text-gray-200 ml-auto">
          {filteredTasks.length} tasks
        </span>
      </div>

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
