import { createCategory, deleteCategory, updateCategory } from "../../api/categories";
import { describeError } from "../../api/errors";
import { useData } from "../../contexts/DataContext";
import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { colorEnds, nextUnusedColor } from "../../lib/categoryColors";
import { useToast } from "../../contexts/ToastContext";
import {
  FaPlus,
  FaXmark,
  FaTrash
} from "react-icons/fa6";
import { TaskCategory } from "../../types/taskTypes";
import { CustomSelect, EditButton, useScrollLock, type SelectOption } from "@reavir/ui";
import { DEFAULT_REMINDER_HOURS } from "../../shared/notificationText";

/** When its tasks' notifications start: the times the server sends them (claim_due_reminders). */
const REMINDER_OPTIONS: SelectOption<number>[] = [24, 12, 6, 5, 4, 3, 2, 1].map(h => ({ key: h, name: `${h} h before due` }));

/** Only once the whole palette is used. */
const FALLBACK_COLOR = '#3b82f6';

/** A category's colour, or gradient, as a background. */
const colorBackground = (color: string) => ({ background: `linear-gradient(to right, ${colorEnds(color).join(", ")})` });

interface CategoriesModalProps {
  hideModal: () => void;
}

export function CategoriesModal({
  hideModal
}: CategoriesModalProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Partial<TaskCategory> | null>( null);

  const [formName, setFormName] = useState('');
  const [formColor, setFormColor] = useState(FALLBACK_COLOR);
  const [formReminderHours, setFormReminderHours] = useState(DEFAULT_REMINDER_HOURS);

  const { categories, fetchCategories } = useData();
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

  const usedColors = categories.filter(c => c.id !== editingCategory?.id).map(c => c.color);
  const suggestedColor = nextUnusedColor(usedColors, formColor);

  const resetForm = () => {
    setFormName('');
    setFormReminderHours(DEFAULT_REMINDER_HOURS);
    setIsAdding(false);
    setEditingCategory(null);
  };

  const startEditing = (category: TaskCategory) => {
    setEditingCategory({
      id: category.id,
      name: category.name,
      color: category.color,
      reminder_hours: category.reminder_hours
    });
    setFormName(category.name);
    setFormColor(category.color);
    setFormReminderHours(category.reminder_hours);
    setIsAdding(false);
  };

  const handleAddCategory = async () => {
    if (!formName.trim()) return;

    try {
      await createCategory({
        name: formName.trim(),
        color: formColor,
        reminder_hours: formReminderHours
      });
      resetForm();
      fetchCategories();
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };

  const handleUpdateCategory = async () => {
    if (!editingCategory || !formName.trim()) return;

    try {
      const changes: Partial<Omit<TaskCategory, 'id'>> = {};

      if (formName !== editingCategory.name) {
        changes.name = formName.trim();
      }

      if (formColor !== editingCategory.color) {
        changes.color = formColor.trim();
      }

      if (formReminderHours !== editingCategory.reminder_hours) {
        changes.reminder_hours = formReminderHours;
      }

      if (editingCategory.id !== undefined && Object.keys(changes).length > 0) {
        await updateCategory(editingCategory.id, changes);
      }

      resetForm();
      fetchCategories();
    } catch (error) {
      showToast(describeError(error), { type: 'error' })
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('Are you sure? Task using this category will become uncategorized!')) return;

    try {
      await deleteCategory(id);
      fetchCategories();
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  }

  const isEditing = editingCategory !== null;
  const formTitle = isEditing ? 'Edit Category' : 'New Category';
  const saveAction = isEditing ? handleUpdateCategory : handleAddCategory;

  return (
    <div className="fixed inset-x-0 bottom-0 top-0 bg-black/95 flex justify-center z-50">
      {/* Content */}
      <div role="dialog" aria-label="Categories" className="mt-16 mx-2 md:mx-0 bg-gray-900 rounded-lg border border-gray-800 w-full max-w-125 h-fit max-h-[min(43.75rem,calc(100dvh-5rem))] max-sm:mt-[calc(var(--safe-top)+3.5rem)] max-sm:max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-4.5rem)] overflow-hidden flex flex-col">
        {/* Fixed Header - doesn't move */}
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-medium text-gray-400">All Categories</h3>
            <Button
              color="primary"
              size="xs"
              onClick={() => {
                resetForm();
                setFormColor(nextUnusedColor(categories.map(c => c.color)) ?? FALLBACK_COLOR);
                setIsAdding(true);
              }}
              disabled={isEditing}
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
          {/* Add/Edit Form */}
          {(isAdding || isEditing) && (
            <div className="bg-gray-800/50 p-3 rounded-lg space-y-3">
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
                placeholder="Category name"
                className="w-full bg-gray-700 text-white text-sm px-3 py-2 rounded-md border border-gray-600 focus:outline-none focus:border-blue-500"
                autoFocus
              />

              {/* Color Section */}
              <div className="flex flex-wrap justify-between gap-x-6 gap-y-3">
                {/* Color Selection: a picker for each end of a gradient */}
                <div className="flex items-center gap-3">
                  <label className="text-xs text-gray-400">Color:</label>
                  {formColor.split(',').map((color, index, ends) => (
                    <input
                      key={index}
                      type="color"
                      aria-label={ends.length > 1 ? (index === 0 ? 'Color from' : 'Color to') : 'Color'}
                      value={color}
                      onChange={(e) => setFormColor(ends.map((end, i) => (i === index ? e.target.value : end)).join(','))}
                      className="w-8 h-8 max-sm:w-11 max-sm:h-11 rounded cursor-pointer bg-transparent"
                    />
                  ))}
                  {!formColor.includes(',') && <span className="text-xs text-gray-400">{formColor}</span>}
                </div>

                {/* The next color no category has */}
                {suggestedColor && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400">Unused:</span>
                    <button
                      type="button"
                      onClick={() => setFormColor(suggestedColor)}
                      aria-label="Use unused color"
                      className="w-8 h-8 max-sm:w-11 max-sm:h-11 rounded border border-white/30 hover:border-white cursor-pointer"
                      style={colorBackground(suggestedColor)}
                    />
                  </div>
                )}

                {/* Preview */}
                <div className="flex items-center gap-3">
                  <label className="text-xs text-gray-400">Preview:</label>
                  <Button
                    color={formColor}
                    size="xs"
                    glass
                  >
                    Glass
                  </Button>
                  <Button
                    color={formColor}
                    size="xs"
                  >
                    Regular
                  </Button>
                </div>
              </div>

              {/* When reminders start */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-400 whitespace-nowrap">Reminders from:</span>
                <CustomSelect<number>
                  label="Reminders from"
                  value={formReminderHours}
                  onChange={(hours) => setFormReminderHours(hours as number)}
                  options={REMINDER_OPTIONS}
                />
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

          {/* Categories List */}
          <div className="space-y-2">
            {categories.map((category) => {
              const isEditingThis = editingCategory?.id === category.id;
              return (
                <div
                  key={category.id}
                  className={`
                    flex items-center justify-between p-2 rounded-lg group transition-colors
                    ${isEditingThis ? 'bg-gray-700' : 'bg-slate-800'}
                  `}
                >
                  <div className="flex items-center gap-3">
                    {/* Color */}
                    <div 
                      className="w-4 h-4 rounded-full" 
                      style={colorBackground(category.color)}
                    />
                     {/* Name */}
                    <span className="text-sm text-white">{category.name}</span>
                  </div>
                  {/* Action buttons */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <EditButton onClick={() => startEditing(category)} label="Edit category" />
                    <button
                      onClick={() => handleDeleteCategory(category.id)}
                      className="text-gray-400 hover:text-red-500 p-1"
                      title="Delete category"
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