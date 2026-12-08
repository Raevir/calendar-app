import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { FaImage, FaTrash, FaXmark } from "react-icons/fa6";
import { TbCalendarRepeat } from "react-icons/tb";
import { Task, TaskCategory, TaskGenre } from "../../types/taskTypes";
import { parseUtc, toApi, formatLocalDateTime, parseLocalDateTime } from "../../lib/time";
import { nextOccurrence } from "../../lib/recurrence";
import { parseColors, DEFAULT_COLOR_GRADIENT } from "../../lib/colors";
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { Button } from "../ui/Button";
import DurationInput from "../input/DurationInput";
import { DateTimeField } from "../input/DateTimeField";
import { iconUrl } from "../../api/images";

/** What the form saves; dates are UTC ISO strings, null when unchanged. */
export interface TaskEditValues {
  title: string;
  description: string | null;
  category_id: number | null;
  genre_id: number | null;
  due_datetime: string | null;
  created_at: string | null;
  /** '' clears the recurrence. */
  recurrence_type: '' | 'days' | 'month';
  recurrence_value: number | null;
}

interface TaskEditModalProps {
  task: Task;
  categories: TaskCategory[];
  genres: TaskGenre[];
  now: number;
  /** A newly picked background image, not saved yet. */
  pendingImage: string | null;
  currentImage: string | null;
  /** True while the image picker is open on top; keyboard shortcuts are left to it. */
  isImagePickerOpen: boolean;
  onPickImage: () => void;
  onSave: (values: TaskEditValues) => Promise<boolean>;
  onCancel: () => void;
  onDelete: () => void;
}

const inputClass =
  "w-full bg-gray-800/80 text-white text-sm px-3 py-2 rounded-md border border-white/15 " +
  "focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400 placeholder:text-gray-500";

function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-gray-300">{label}</span>
      {children}
      {hint && <span className="text-xs text-gray-400">{hint}</span>}
    </label>
  );
}

export function TaskEditModal({
  task,
  categories,
  genres,
  now,
  pendingImage,
  currentImage,
  isImagePickerOpen,
  onPickImage,
  onSave,
  onCancel,
  onDelete,
}: TaskEditModalProps) {
  // Date fields hold local "YYYY-MM-DD HH:mm" text; converted to UTC on save.
  const initialDue = task.due_datetime ? formatLocalDateTime(parseUtc(task.due_datetime)) : '';
  const initialStart = formatLocalDateTime(parseUtc(task.created_at));

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(task.category?.id ?? null);
  const [genreId, setGenreId] = useState<number | null>(task.genre?.id ?? null);
  const [due, setDue] = useState(initialDue);
  const [dueMode, setDueMode] = useState<'date' | 'duration'>('date');
  const [repeat, setRepeat] = useState<'' | 'days' | 'month'>(
    task.recurrence_type === 'days' || task.recurrence_type === 'month' ? task.recurrence_type : ''
  );
  const [repeatValue, setRepeatValue] = useState<number>(task.recurrence_value ?? 7);
  const [start, setStart] = useState(initialStart);
  const [isSaving, setIsSaving] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  // Stop the page behind from scrolling while the dialog is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const dueDate = parseLocalDateTime(due);
  const startDate = parseLocalDateTime(start);
  const dueInvalid = due.trim() !== '' && !dueDate;
  const startInvalid = !!repeat && !startDate;

  const repeatError =
    repeat === 'days' && !(repeatValue >= 1) ? 'Enter a number of days (1 or more).' :
    repeat === 'month' && !(repeatValue >= 1 && repeatValue <= 31) ? 'Enter a day of the month (1–31).' :
    null;

  // Live preview of when the next copy will be created
  const previewNext = repeat && !repeatError
    ? nextOccurrence({
        ...task,
        recurrence_type: repeat,
        recurrence_value: repeatValue,
        created_at: startDate ? toApi(startDate) : task.created_at,
      }, now)
    : null;

  const canSave = title.trim().length > 0 && !repeatError && !dueInvalid && !startInvalid && !isSaving;

  const save = async () => {
    if (!canSave) return;
    setIsSaving(true);
    const saved = await onSave({
      title: title.trim(),
      description: description.trim() || null,
      category_id: categoryId,
      genre_id: genreId,
      due_datetime: due !== initialDue && dueDate ? toApi(dueDate) : null,
      created_at: start !== initialStart && startDate ? toApi(startDate) : null,
      recurrence_type: repeat,
      recurrence_value: repeat ? repeatValue : null,
    });
    if (!saved) setIsSaving(false);
  };

  // Esc cancels, Ctrl+Enter saves
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isImagePickerOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  const genre = genres.find(g => g.id === genreId);
  const colors = genre ? parseColors(genre.colors) : DEFAULT_COLOR_GRADIENT;
  const imageUrl = pendingImage ?? currentImage;

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-(--cal-frame-top) z-[200] flex items-center justify-center bg-black/70 p-4 max-sm:p-2 max-sm:pt-[calc(var(--cal-safe-top)+0.5rem)] max-sm:pb-[calc(var(--safe-bottom)+0.5rem)]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <GradientBorderWrapper padding="p-[6px]" colors={colors} className="w-full max-w-md">
        <form
          role="dialog"
          aria-label="Edit task"
          className="flex flex-col max-h-[calc(100dvh-var(--cal-frame-top)-4rem)] max-sm:max-h-[calc(100dvh-var(--cal-frame-top)-var(--cal-safe-top)-var(--safe-bottom)-1rem-14px)] rounded-lg border border-black bg-gray-950 text-white"
          onSubmit={(e) => { e.preventDefault(); save(); }}
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-white/10">
            {genre?.icon && (
              <img src={iconUrl(genre.icon)} alt="" className="w-8 h-8 border-2 border-black rounded object-contain" />
            )}
            <h2 className="flex-1 text-lg font-bold">Edit task</h2>
            <button type="button" onClick={onCancel} title="Close (Esc)"
              className="w-7 h-7 max-sm:w-11 max-sm:h-11 max-sm:-mr-2 flex items-center justify-center rounded hover:bg-white/10 cursor-pointer">
              <FaXmark />
            </button>
          </div>

          {/* Fields */}
          <div className="flex flex-col gap-4 px-5 py-4 overflow-y-auto">
            <Field label="Title">
              <input ref={titleRef} className={inputClass} value={title}
                onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" />
            </Field>

            <Field label="Description">
              <textarea className={twMerge(inputClass, 'resize-none')} rows={3} value={description}
                onChange={(e) => setDescription(e.target.value)} placeholder="Optional details" />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select className={inputClass} value={categoryId ?? ''}
                  onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="" disabled>Choose…</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Activity">
                <select className={inputClass} value={genreId ?? ''}
                  onChange={(e) => setGenreId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="" disabled>Choose…</option>
                  {genres.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </Field>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-300">Due (YYYY-MM-DD HH:mm)</span>
                <div className="flex text-xs rounded-md border border-white/15 overflow-hidden">
                  {(['date', 'duration'] as const).map(mode => (
                    <button key={mode} type="button" onClick={() => setDueMode(mode)}
                      className={`px-2 py-0.5 cursor-pointer ${dueMode === mode ? 'bg-sky-700' : 'hover:bg-white/10'}`}>
                      {mode === 'date' ? 'Date' : 'In…'}
                    </button>
                  ))}
                </div>
              </div>
              {dueMode === 'date' ? (
                <DateTimeField className={inputClass} value={due} onChange={setDue} aria-label="Due date" />
              ) : (
                // DurationInput works with "YYYY-MM-DDTHH:mm"; convert to and from the text format
                <DurationInput
                  value={dueDate ? formatLocalDateTime(dueDate).replace(' ', 'T') : ''}
                  onChange={(v) => { const d = parseLocalDateTime(v); if (d) setDue(formatLocalDateTime(d)); }}
                />
              )}
            </div>

            <div className="flex flex-col gap-2 rounded-md border border-white/10 p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-300">
                <TbCalendarRepeat className="w-4 h-4" /> Repeat
              </div>
              <div className="flex items-center gap-2">
                <select className={twMerge(inputClass, 'flex-1 min-w-0')} value={repeat}
                  onChange={(e) => setRepeat(e.target.value as '' | 'days' | 'month')}>
                  <option value="">Doesn't repeat</option>
                  <option value="days">Every N days</option>
                  <option value="month">Monthly, on day</option>
                </select>
                {repeat && (
                  <input type="number" className={twMerge(inputClass, 'w-20 shrink-0')} value={Number.isNaN(repeatValue) ? '' : repeatValue}
                    min={1} max={repeat === 'month' ? 31 : undefined}
                    onChange={(e) => setRepeatValue(parseInt(e.target.value))}
                    aria-label={repeat === 'days' ? 'Number of days' : 'Day of the month'} />
                )}
              </div>

              {repeat && (
                <Field
                  label="Starts on (YYYY-MM-DD HH:mm)"
                  hint={repeatError
                    ? <span className="text-red-300">{repeatError}</span>
                    : previewNext && <>Next copy: <span className="text-sky-200">{previewNext.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}</span></>}
                >
                  <DateTimeField className={inputClass} value={start} onChange={setStart} aria-label="Starts on" />
                </Field>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div
                className="w-16 h-16 shrink-0 rounded-md border border-white/15 bg-gray-800 bg-cover bg-center"
                style={{ backgroundImage: imageUrl ? `url("${imageUrl}")` : undefined }}
              />
              <Button type="button" onClick={onPickImage} color="transparent" glass size="xs" className="rounded-md">
                <span className="flex items-center gap-1.5"><FaImage /> {imageUrl ? 'Change image' : 'Add image'}</span>
              </Button>
              {pendingImage && <span className="text-xs text-gray-400">New image, saved with the task</span>}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 px-5 py-3 border-t border-white/10">
            <button type="button" onClick={onDelete}
              className="flex items-center gap-1.5 text-sm text-red-300 px-2 py-1 rounded hover:bg-red-500/20 cursor-pointer">
              <FaTrash className="w-3.5 h-3.5" /> Delete
            </button>
            <div className="flex-1" />
            <Button type="button" onClick={onCancel} color="transparent" glass size="sm" className="rounded-md">
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave} color="primary" size="sm" className="rounded-md"
              title="Save (Ctrl+Enter)">
              {isSaving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </GradientBorderWrapper>
    </div>
  );
}
