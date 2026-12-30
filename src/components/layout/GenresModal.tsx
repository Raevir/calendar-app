import { createGenre, deleteGenre, updateGenre } from "../../api/genres";
import { describeError } from "../../api/errors";
import { iconUrl, listIcons, uploadIcon } from "../../api/images";
import { useData } from "../../contexts/DataContext";
import { ChangeEvent, useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { parseColors, DEFAULT_COLOR_GRADIENT } from "../../lib/colors";
import { useToast } from "../../contexts/ToastContext";
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { 
  FaPlus,
  FaXmark,
  FaTrash,
  FaPalette,
  FaCirclePlus
} from "react-icons/fa6";
import { TaskGenre } from "../../types/taskTypes";
import { CustomSelect, EditButton, useScrollLock } from "@reavir/ui";
import { GAMES, gameInfo, type GameId } from "@reavir/games";

interface GenresModalProps {
  hideModal: () => void;
}

export function GenresModal({ hideModal } : GenresModalProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingGenre, setEditingGenre] = useState<Partial<TaskGenre> | null>( null);
  
  const [formName, setFormName] = useState('');
  const [formColors, setFormColors] = useState<string[]>(DEFAULT_COLOR_GRADIENT);
  const [formIcon, setFormIcon] = useState<string>('');
  // The game it is (@reavir/games): turned off in the hub's settings, the genre and its tasks go.
  const [formGame, setFormGame] = useState<GameId | null>(null);

  const [availableIcons, setAvailableIcons] = useState<string[]>([]);

  const { genres, fetchGenres } = useData();
  const { showToast } = useToast();

  // Stop the page behind from scrolling while this is open
  useScrollLock();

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

  // Initial icon load
  useEffect(() => {
    loadAvailableIcons();
  }, []);

  const resetForm = () => {
    setFormName('');
    setFormColors(DEFAULT_COLOR_GRADIENT);
    setFormIcon(availableIcons[0] || '');
    setFormGame(null);
    setIsAdding(false);
    setEditingGenre(null);
  };

  const startEditing = (genre: TaskGenre) => {
    setEditingGenre({
      id: genre.id,
      name: genre.name,
      colors: parseColors(genre.colors),
      icon: genre.icon,
      game: genre.game
    });
    setFormName(genre.name);
    setFormGame(genre.game ?? null);
    setFormColors(parseColors(genre.colors));
    setFormIcon(genre.icon || availableIcons[0] || '');
    setIsAdding(false);
  };

  const loadAvailableIcons = async () => {
    try {
      const icons = await listIcons();
      setAvailableIcons(icons);
      if (icons.length > 0) setFormIcon(icons[0]);
    } catch (error) {
      showToast(describeError(error), { type: 'error' })
    }
  };

  const handleUploadIcon = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;

    try {
      const name = await uploadIcon(file);
      setAvailableIcons(icons => icons.includes(name) ? icons : [...icons, name].sort());
      setFormIcon(name);
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };

  const addColorField = () => {
    setFormColors([...formColors, DEFAULT_COLOR_GRADIENT[0]]);
  };

  const updateColor = (index: number, color: string) => {
    const updated = [...formColors];
    updated[index] = color;
    setFormColors(updated);
  };

  const removeColor = (index: number) => {
    if (formColors.length > 1) {
      setFormColors(formColors.filter((_, i) => i !== index));
    }
  };

  const handleAddGenre = async () => {
    if (!formName.trim()) return;

    try {
      await createGenre({
        name: formName.trim(),
        colors: formColors,
        icon: formIcon || null,
        game: formGame
      });
      resetForm();
      fetchGenres();
    } catch (error) {
      showToast(describeError(error), { type: 'error' })
    }
  };

  const handleUpdateGenre = async () => {
    if (!editingGenre || !formName.trim()) return;

    try {
      const changes: { name?: string; colors?: string[]; icon?: string | null; game?: GameId | null } = {};

      if (formName !== editingGenre.name) {
        changes.name = formName.trim();
      }

      if (JSON.stringify(formColors) !== JSON.stringify(editingGenre.colors)) {
        changes.colors = formColors;
      }

      if (formIcon !== editingGenre.icon) {
        changes.icon = formIcon || null;
      }

      if (formGame !== (editingGenre.game ?? null)) {
        changes.game = formGame;
      }

      if (editingGenre.id !== undefined && Object.keys(changes).length > 0) {
        await updateGenre(editingGenre.id, changes);
      }

      resetForm();
      fetchGenres();
    } catch (error) {
      showToast(describeError(error), { type: 'error' })
    }
  };

  const handleDeleteGenre = async (id: number) => {
    if (!confirm('Are you sure? Tasks using this genre will become ungenred!')) return;

    try {
      await deleteGenre(id);
      fetchGenres();
    } catch (error) {
      showToast(describeError(error), { type: 'error' })
    }
  };

  const isEditing = editingGenre !== null;
  // A game is one genre at most: not those another genre is already.
  const gameOptions = [
    { key: 'none', name: 'None' },
    ...GAMES.filter(g => !genres.some(other => other.game === g.id && other.id !== editingGenre?.id))
      .map(g => ({ key: g.id, name: g.name, icon: g.icon })),
  ];
  const formTitle = isEditing ? 'Edit Genre' : 'New Genre';
  const saveAction = isEditing ? handleUpdateGenre : handleAddGenre;

  return (
    <div className="fixed inset-x-0 bottom-0 top-0 bg-black/95 flex justify-center z-50">
      {/* Content */}
      <div role="dialog" aria-label="Genres" className="mt-16 mx-2 md:mx-0 bg-gray-900 rounded-lg border border-gray-800 w-full max-w-125 h-fit max-h-[min(43.75rem,calc(100dvh-5rem))] max-sm:mt-[calc(var(--safe-top)+3.5rem)] max-sm:max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-4.5rem)] overflow-hidden flex flex-col">
        {/* Fixed Header */}
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-medium text-gray-400">All Genres</h3>
            <Button
              color="primary"
              size="xs"
              onClick={() => {
                resetForm();
                setIsAdding(true);
              }}
              disabled={isEditing}
            >
              <div className='flex items-center gap-1.5'>
                <FaPlus className="h-3 w-3" strokeWidth={2} />
                New Genre
              </div>
            </Button>
          </div>
        </div>
        
        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Add/Edit Form */}
          {(isAdding || isEditing) && (
            <div className="bg-gray-800/50 p-3 rounded-lg space-y-3 mb-4">
              <div className="flex justify-between items-center">
                <h4 className="text-sm text-gray-300">{formTitle}</h4>
                <button
                  onClick={resetForm}
                  className="text-gray-500 hover:text-gray-400"
                >
                  <FaXmark className="w-4 h-4" />
                </button>
              </div>

              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Genre name"
                className="w-full bg-gray-700 text-white text-sm px-3 py-2 rounded-md border border-gray-600 focus:outline-none focus:border-blue-500"
                autoFocus
              />

              <div className="space-y-2">
                <label className="text-xs text-gray-400">Game:</label>
                <CustomSelect
                  value={formGame ?? 'none'}
                  onChange={key => setFormGame(key === 'none' || key === null ? null : key as GameId)}
                  options={gameOptions}
                  label="Game"
                />
              </div>
              
              {/* Colors Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-gray-400 flex items-center gap-1">
                    <FaPalette className="w-3 h-3" />
                    Colors (ordered):
                  </label>
                  <Button
                    color="primary"
                    size="xs"
                    onClick={addColorField}
                  >
                    <div className='flex items-center gap-0.5'>
                      <FaCirclePlus className="w-3 h-3 mr-1" />
                      Add Color
                    </div>
                  </Button>
                </div>
                
                {/* Color List */}
                <div className="space-y-2 pr-1">
                  {formColors.map((color, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 w-6">
                        #{index + 1}
                      </span>
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => updateColor(index, e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="text"
                        value={color}
                        onChange={(e) => updateColor(index, e.target.value)}
                        className="flex-1 bg-gray-700 text-white text-xs px-2 py-1.5 rounded-md border border-gray-600 focus:outline-none focus:border-blue-500 font-mono"
                      />
                      {formColors.length > 1 && (
                        <button
                          onClick={() => removeColor(index)}
                          className="text-gray-500 hover:text-red-500"
                        >
                          <FaTrash className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                
                {/* Preview */}
                {formColors.length > 0 && (
                  <div className="mt-2">
                    <div className="text-xs text-gray-400 mb-1">Preview:</div>
                      <div className='flex flex-wrap items-center justify-around'>
                        <GradientBorderWrapper variant='linear' colors={formColors} padding="p-[5px]">
                          <div className='bg-black rounded h-12 w-12'></div>
                        </GradientBorderWrapper>

                        <GradientBorderWrapper variant='linear' colors={formColors} padding="p-[5px]">
                          <div className='bg-white border bolder-black rounded h-12 w-12'></div>
                        </GradientBorderWrapper>

                        <GradientBorderWrapper variant='rotate' colors={formColors} padding="p-[5px]">
                          <div className='bg-white border bolder-black rounded h-12 w-12'></div>
                        </GradientBorderWrapper>
                        
                        <GradientBorderWrapper variant='rotate' colors={formColors} padding="p-[5px]">
                          <div className='bg-black rounded h-12 w-12'></div>
                        </GradientBorderWrapper>
                      </div>
                  </div>
                )}
              </div>

              {/* Icon Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-gray-400">Icon:</label>
                  <label className="text-xs text-purple-300 hover:text-purple-200 cursor-pointer">
                    Upload icon…
                    <input
                      type="file"
                      accept=".png,.svg,.ico,.webp"
                      onChange={handleUploadIcon}
                      className="hidden"
                    />
                  </label>
                </div>
                {availableIcons.length > 0 ? (
                  <div className="grid grid-cols-6 gap-2 max-h-32 overflow-y-auto p-2 bg-gray-900 rounded-lg">
                    {availableIcons.map((icon) => (
                      <button
                        key={icon}
                        onClick={() => setFormIcon(icon)}
                        className={`
                          p-2 rounded-lg border-2 transition-all
                          ${formIcon === icon 
                            ? 'border-purple-500 bg-purple-500/20' 
                            : 'border-transparent hover:bg-gray-700'
                          }
                        `}
                      >
                        <img
                          src={iconUrl(icon)}
                          alt={icon}
                          className="w-6 h-6 object-contain mx-auto"
                        />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-gray-500 p-2 bg-gray-900 rounded-lg">
                    No icons yet. Upload a .png, .svg, .ico or .webp file.
                  </div>
                )}
              </div>

              {/* Form Actions */}
              <div className="flex gap-2">
                <Button
                  color="primary"
                  size="sm"
                  onClick={saveAction}
                  className="flex-1"
                >
                  {isEditing ? 'Update' : 'Save'}
                </Button>
                <Button
                  color="error"
                  size="sm"
                  onClick={resetForm}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Genres List */}
          <div className="space-y-2">
            {genres.map((genre) => {
              const genreColors = parseColors(genre.colors);
              const isEditingThis = editingGenre?.id === genre.id;
              return (
                <div
                  key={genre.id}
                  className={`
                    flex items-center justify-between p-2 rounded-lg group transition-colors
                    ${isEditingThis ? 'bg-gray-700' : 'bg-slate-800'}
                  `}
                >
                  <div className="flex items-center gap-3">
                    {/* Icon */}
                    {genre.icon && (
                      <img
                        src={iconUrl(genre.icon)}
                        alt={genre.name}
                        className=" w-8 h-8 border border-black rounded-lg object-contain"
                      />
                    )}

                    {/* Color */}
                    <GradientBorderWrapper
                      padding="p-[4px]"
                      colors={genreColors}
                    >
                      <span className="text-xs bg-black px-2 py-0.5 rounded-full text-gray-200">
                        {genreColors.length}
                      </span>
                    </GradientBorderWrapper>

                    {/* Name */}
                    <span className="flex-1 text-sm rounded-lg text-white">
                      {genre.name}
                    </span>
                    {genre.game && (
                      <span className="text-xs text-gray-400">{gameInfo(genre.game).short}</span>
                    )}
                    {genre.hidden && <span className="rounded bg-white/[0.06] px-1.5 text-xs text-gray-400">Off</span>}
                  </div>
                  
                  {/* Action buttons */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <EditButton onClick={() => startEditing(genre)} label="Edit genre" />
                    <button
                      onClick={() => handleDeleteGenre(genre.id)}
                      className="text-gray-400 hover:text-red-500 p-1"
                      title="Delete genre"
                    >
                      <FaTrash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Close Button */}
      <button
        onClick={hideModal}
        aria-label="Close"
        className="absolute top-10 right-4 md:top-16 md:right-8 max-sm:top-[calc(var(--safe-top)+0.25rem)] max-sm:right-1 max-sm:p-3 text-gray-400 hover:text-white"
      >
        <FaXmark className="w-5 h-5" />
      </button>
    </div>
  );
}