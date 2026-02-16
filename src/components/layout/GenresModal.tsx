import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { TaskGenre } from "../../types";
import { Button } from "../ui/Button";
import { 
  FaPlus,
  FaXmark,
  FaTrash
} from "react-icons/fa6";

interface GenresModalProps {
  genres: TaskGenre[];
  onGenresChange: () => void;
  hideModal: () => void;
}

export function GenresModal({
  genres,
  onGenresChange,
  hideModal
}: GenresModalProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#885CF6');
  const [selectedIcon, setSelectedIcon] = useState<string>('');
  const [availableIcons, setAvailableIcons] = useState<string[]>([]);

  useEffect(() => {
    loadAvailableIcons();
  }, []);

  const loadAvailableIcons = async () => {
    try {
      const icons = await invoke<string[]>('get_available_icons');
      setAvailableIcons(icons);
      if (icons.length > 0) setSelectedIcon(icons[0]);
    } catch (error) {
      console.error("Failed to load icons:", error)
    }
  };

  const handleAddGenre = async () => {
    if (!newName.trim()) return;

    try {
      await invoke('create_genre', {
        name: newName.trim(),
        color: newColor,
        icon: selectedIcon || null
      });
      setNewName('');
      setNewColor('#885CF6');
      setSelectedIcon(availableIcons[0] || '');
      setIsAdding(false);
      onGenresChange();
    } catch (error) {
      console.error('Failed to create genre:', error);
    }
  };

  const handleDeleteGenre = async (id: number) => {
    if (!confirm('Are you sure? Task using this genre will become ungenred!')) return;

    try {
      await invoke('delete_genre', { id });
      onGenresChange();
    } catch (error) {
      console.error('Failed to delete genre:', error)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/95 flex justify-center z-50">
      {/* Content */}
      <div className="mt-16 bg-gray-900 rounded-lg border border-gray-800 w-[500px] h-fit max-h-[700px] overflow-hidden flex flex-col">
        {/* Fixed Header - doesn't move */}
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-medium text-gray-400">All Genres</h3>
            <Button
              color="primary"
              size="xs"
              onClick={() => setIsAdding(true)}
              className="flex items-center"
            >
              <FaPlus className="h-3 w-3 mr-1" strokeWidth={2} />
              New Genre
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
                placeholder="Genre name"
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
              <div className="space-y-2">
                <label className="text-xs text-gray-400">Icon:</label>
                {availableIcons.length > 0 ? (
                  <div className="grid grid-cols-6 gap-2 max-h-32 overflow-y-auto p-2 bg-gray-900 rounded-lg">
                    {availableIcons.map((icon) => (
                      <button
                        key={icon}
                        onClick={() => setSelectedIcon(icon)}
                        className={`
                          p-2 rounded-lg border-2 transition-all
                          ${selectedIcon === icon 
                            ? 'border-purple-500 bg-purple-500/20' 
                            : 'border-transparent hover:bg-gray-700'
                          }
                        `}
                      >
                        <img 
                          src={`/icons/${icon}`} 
                          alt={icon}
                          className="w-6 h-6 object-contain mx-auto"
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-gray-500 p-2 bg-gray-900 rounded-lg">
                    No icons available. Place .png files in your icons folder.
                  </div>
                )}
                {selectedIcon && (
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <span>Selected:</span>
                    <img src={`/icons/${selectedIcon}`} alt="" className="w-4 h-4 object-contain" />
                    <span>{selectedIcon}</span>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  color="primary"
                  size="sm"
                  onClick={handleAddGenre}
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

          {/* Genres List */}
          <div className="space-y-2">
            {genres.map((genre) => (
              <div
                key={genre.id}
                className="flex items-center justify-between bg-gray-800/30 p-2 rounded-lg group hover:bg-gray-800/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {genre.icon && (
                    <img
                      src={`/icons/${genre.icon}`}
                      alt={genre.name}
                      className="w-8 h-8 object-contain"
                    />
                  )}
                  <div 
                    className="w-4 h-4 rounded-full" 
                    style={{ backgroundColor: genre.color }}
                  />
                  <span className="text-sm text-white">{genre.name}</span>
                </div>
                <button
                  onClick={() => handleDeleteGenre(genre.id)}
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
        className="absolute top-8 right-8 text-gray-400 hover:text-white"
      >
        <FaXmark className="w-5 h-5" />
      </button>
    </div>
  );
}