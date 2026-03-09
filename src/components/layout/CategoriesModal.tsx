import { invoke } from "@tauri-apps/api/core";
import { useData } from "../../contexts/DataContext";
import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { 
  FaPlus,
  FaXmark,
  FaTrash
} from "react-icons/fa6";

interface CategoriesModalProps {
  hideModal: () => void;
}

export function CategoriesModal({
  hideModal
}: CategoriesModalProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#3B82F6');

  const { categories, fetchCategories } = useData();

  // Remove scroll from main view
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideModal();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  const handleAddCategory = async () => {
    if (!newName.trim()) return;

    try {
      await invoke('create_category', {
        name: newName.trim(),
        color: newColor
      });
      setNewName('');
      setNewColor('#3B82F6');
      setIsAdding(false);
      fetchCategories();
    } catch (error) {
      console.error('Failed to create category:', error);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('Are you sure? Task using this category will become uncategorized!')) return;

    try {
      await invoke('delete_category', { id });
      fetchCategories();
    } catch (error) {
      console.error('Failed to delete category:', error)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/95 flex justify-center z-50">
      {/* Content */}
      <div className="mt-16 bg-gray-900 rounded-lg border border-gray-800 w-125 h-fit max-h-175 overflow-hidden flex flex-col">
        {/* Fixed Header - doesn't move */}
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-medium text-gray-400">All Categories</h3>
            <Button
              color="primary"
              size="xs"
              onClick={() => setIsAdding(true)}
            >
              <div className='flex items-center gap-1.5'>
                <FaPlus className="h-3 w-3" strokeWidth={2} />
                New Category
              </div>
            </Button>
          </div>
        </div>
        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Add Form */}
          {isAdding && (
            <div className="bg-gray-800/50 p-3 rounded-lg space-y-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Category name"
                className="w-full bg-gray-700 text-white text-sm px-3 py-2 rounded-md border border-gray-600 focus:outline-none focus:border-blue-500"
                autoFocus
              />
              <div className="flex items-center gap-3">
                <label className="text-xs text-gray-400">Color:</label>
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer bg-transparent"
                />
                <span className="text-xs text-gray-400">{newColor}</span>
              </div>
              <div className="flex gap-2">
                <Button
                  color="primary"
                  size="sm"
                  onClick={handleAddCategory}
                  className="flex-1"
                >
                  Save
                </Button>
                <Button
                  color="error"
                  size="sm"
                  onClick={() => setIsAdding(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Categories List */}
          <div className="space-y-2">
            {categories.map((category) => (
              <div
                key={category.id}
                className="flex items-center justify-between bg-gray-800/30 p-2 rounded-lg group hover:bg-gray-800/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div 
                    className="w-4 h-4 rounded-full" 
                    style={{ backgroundColor: category.color }}
                  />
                  <span className="text-sm text-white">{category.name}</span>
                </div>
                <button
                  onClick={() => handleDeleteCategory(category.id)}
                  className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all"
                >
                  <FaTrash className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Close Button */}
      <button
        onClick={hideModal}
        className="absolute top-16 right-8 text-gray-400 hover:text-white"
      >
        <FaXmark className="w-5 h-5" />
      </button>
    </div>
  );
}