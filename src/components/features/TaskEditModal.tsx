import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { FaCopy, FaImage, FaTrash, FaXmark } from "react-icons/fa6";
import { Task, TaskCategory, TaskGenre } from "../../types/taskTypes";
import { parseUtc, toApi, formatLocalDateTime, parseLocalDateTime } from "../../lib/time";
import { nextCopyOf, ordinal, previewNextTask, startBefore } from "../../lib/recurrence";
import { parseRecurrence } from "../../shared/recurrenceRules";
import { parseColors, DEFAULT_COLOR_GRADIENT } from "../../lib/colors";
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { Button } from "../ui/Button";
import DurationInput from "../input/DurationInput";
import { iconUrl } from "../../api/images";
import { categoryOptions, genreOptions } from "../../lib/selectOptions";
import { CustomSelect, DateField, Segmented, useScrollLock } from "@reavir/ui";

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
  /** Editing a saved task, or filling in a new one (a draft: no Delete; every field is sent). */
  mode?: 'edit' | 'create';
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
  /** Only when editing. */
  onDelete?: () => void;
  /** Only when editing: starts a new task from the form as it is now. */
  onDuplicate?: (copy: Task) => void;
}

const inputClass =
  "w-full bg-gray-800/80 text-white text-sm px-3 py-2 rounded-md border border-white/15 " +
  "focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400 placeholder:text-gray-500";

const labelClass = "text-xs font-medium text-gray-300";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}


const REPEAT_OPTIONS: ['' | 'days' | 'month', string][] = [['', 'Never'], ['days', 'Every N days'], ['month', 'Monthly']];

/**
 * When a recurring task's next copy is made: when this one is due (back to back, the period is
 * the whole interval), or at a time of its own after that (the due is shorter than the interval).
 */
type CopyAt = 'due' | 'after';
const COPY_AT_OPTIONS: [CopyAt, string][] = [['due', 'At due'], ['after', 'After due']];

const formatCopyTime = (d: Date) =>
  d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export function TaskEditModal({
  mode = 'edit',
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
  onDuplicate,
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
  // The number of days of an "Every N days" rule; a monthly rule's day comes from the next copy.
  const [repeatValue, setRepeatValue] = useState<number>(
    task.recurrence_type === 'days' ? task.recurrence_value ?? 7 : 7
  );
  const isNew = mode === 'create';
  // A recurring task's next copy as saved; for one that doesn't recur yet, its due.
  const savedNextCopy = nextCopyOf(task);
  const initialNextCopy = savedNextCopy ? formatLocalDateTime(savedNextCopy) : initialDue;
  const [copyAt, setCopyAt] = useState<CopyAt>(
    !initialDue ? 'after' : !savedNextCopy || isNew || initialNextCopy === initialDue ? 'due' : 'after'
  );
  const [nextCopy, setNextCopy] = useState(initialNextCopy);
  const [isSaving, setIsSaving] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  // Stop the page behind from scrolling while this is open
  useScrollLock();

  const dueDate = parseLocalDateTime(due);
  const dueInvalid = due.trim() !== '' && !dueDate;

  // When the next copy is made: when this one is due, or at its own time.
  const copyText = copyAt === 'due' ? due : nextCopy;
  const copyDate = parseLocalDateTime(copyText);
  // A monthly rule's day is the next copy's. A saved day past a month's end (31 when the copy
  // is on Feb 28) stays while the copy does.
  const monthDay = task.recurrence_type === 'month' && task.recurrence_value && copyText === initialNextCopy
    ? task.recurrence_value
    : copyDate?.getDate() ?? null;
  const rule = repeat ? parseRecurrence(repeat, repeat === 'days' ? repeatValue : monthDay) : null;
  const recurrenceValue = rule ? (rule.kind === 'days' ? rule.days : rule.day) : null;
  // The task's period starts one interval before its next copy: that is what's saved.
  const startDate = rule && copyDate ? startBefore(rule, copyDate) : null;

  const repeatError =
    !repeat ? null :
    repeat === 'days' && !(repeatValue >= 1) ? 'Enter a number of days (1 or more).' :
    copyAt === 'due' && !dueDate ? 'Set a due date.' :
    !copyDate ? 'Set the next copy.' :
    copyAt === 'after' && dueDate && copyDate < dueDate ? 'The next copy is before the due date.' :
    null;

  // The copy saving makes next, worked out as the server does: if its time has passed, now.
  const copyPreview = rule && startDate && !repeatError
    ? previewNextTask({
        ...task,
        recurrence_type: repeat,
        recurrence_value: recurrenceValue ?? undefined,
        created_at: toApi(startDate),
        due_datetime: dueDate ? toApi(dueDate) : undefined,
      }, now)
    : null;
  const copyMadeNow = !!copyPreview && parseUtc(copyPreview.created_at).getTime() <= now;

  const canSave = title.trim().length > 0 && !repeatError && !dueInvalid && !isSaving;

  /** Turning Repeat on: the next copy at the due, if there is one. */
  const changeRepeat = (next: '' | 'days' | 'month') => {
    if (next === 'days' && !(repeatValue >= 1)) setRepeatValue(7);
    if (!repeat && next) setCopyAt(dueDate ? 'due' : 'after');
    setRepeat(next);
  };

  /** Choosing "After due" with no time of its own yet: it starts at the due. */
  const changeCopyAt = (next: CopyAt) => {
    if (next === 'after' && !parseLocalDateTime(nextCopy)) setNextCopy(due);
    setCopyAt(next);
  };

  const save = async () => {
    if (!canSave) return;
    setIsSaving(true);
    const saved = await onSave({
      title: title.trim(),
      description: description.trim() || null,
      category_id: categoryId,
      genre_id: genreId,
      // Editing sends only what changed (null leaves a date as it is); a new task gets all of it.
      due_datetime: (isNew || due !== initialDue) && dueDate ? toApi(dueDate) : null,
      created_at: repeat && startDate && (isNew || formatLocalDateTime(startDate) !== initialStart) ? toApi(startDate) : null,
      recurrence_type: repeat,
      recurrence_value: repeat ? recurrenceValue : null,
    });
    if (!saved) setIsSaving(false);
  };

  const duplicate = () => onDuplicate?.({
    ...task,
    title,
    description: description || undefined,
    category: categories.find(c => c.id === categoryId),
    genre: genres.find(g => g.id === genreId),
    due_datetime: dueDate ? toApi(dueDate) : undefined,
    recurrence_type: repeat || undefined,
    recurrence_value: recurrenceValue ?? undefined,
  });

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
      // Anchored at the top, not centred: when a switch (Due, Repeat) adds or removes a row, the
      // form grows or shrinks at the bottom, and what's above stays where it is.
      className="fixed inset-x-0 bottom-0 top-0 z-[200] flex items-start justify-center bg-black/70 p-4 pt-[8dvh] max-sm:p-2 max-sm:pt-[calc(var(--safe-top)+0.5rem)] max-sm:pb-[calc(var(--safe-bottom)+0.5rem)]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <GradientBorderWrapper padding="p-[6px]" colors={colors} className="w-full max-w-md">
        <form
          role="dialog"
          aria-label={isNew ? "New task" : "Edit task"}
          className="flex flex-col max-h-[calc(92dvh-1rem-12px)] max-sm:max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-1rem-14px)] rounded-lg border border-black bg-gray-950 text-white"
          onSubmit={(e) => { e.preventDefault(); save(); }}
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-white/10">
            {genre?.icon && (
              <img src={iconUrl(genre.icon)} alt="" className="w-8 h-8 border-2 border-black rounded object-contain" />
            )}
            <h2 className="flex-1 text-lg font-bold">{isNew ? "New task" : "Edit task"}</h2>
            <button type="button" onClick={onCancel} title="Close"
              // Phones close it with Cancel below, or a tap outside.
              className="w-7 h-7 max-sm:hidden flex items-center justify-center rounded hover:bg-white/10 cursor-pointer">
              <FaXmark />
            </button>
          </div>

          {/* Fields */}
          <div className="flex flex-col gap-4 px-5 py-4 overflow-y-auto">
            <Field label="Title">
              <input ref={titleRef} className={inputClass} value={title}
                onChange={(e) => setTitle(e.target.value)} />
            </Field>

            <Field label="Description">
              <textarea className={twMerge(inputClass, 'resize-none')} rows={3} value={description}
                onChange={(e) => setDescription(e.target.value)} />
            </Field>

            <div className="grid grid-cols-[2fr_3fr] gap-3 max-sm:grid-cols-1 max-sm:gap-4">
              {/* Not a Field: its <label> would pass each click on to the dropdown a second time. */}
              <div className="flex flex-col gap-1 min-w-0">
                <span className={labelClass}>Category</span>
                <CustomSelect<number> label="Category" placeholder="Choose…" value={categoryId}
                  onChange={(id) => setCategoryId(id as number | null)} options={categoryOptions(categories)} />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <span className={labelClass}>Activity</span>
                <CustomSelect<number> label="Activity" placeholder="Choose…" value={genreId}
                  onChange={(id) => setGenreId(id as number | null)} options={genreOptions(genres)} />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className={labelClass}>Due</span>
                <Segmented compact label="Due as" value={dueMode} onChange={setDueMode}
                  options={[['date', 'Date'], ['duration', 'In…']]} />
              </div>
              {dueMode === 'date' ? (
                <DateField withTime className={inputClass} value={due} onChange={setDue} aria-label="Due date" />
              ) : (
                // DurationInput works with "YYYY-MM-DDTHH:mm"; convert to and from the text format
                <DurationInput
                  value={dueDate ? formatLocalDateTime(dueDate).replace(' ', 'T') : ''}
                  onChange={(v) => { const d = parseLocalDateTime(v); if (d) setDue(formatLocalDateTime(d)); }}
                />
              )}
            </div>

            {/* Repeat: laid out like Due, a label with a switch, then what the choice needs. */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className={labelClass}>Repeat</span>
                <Segmented compact label="Repeat" value={repeat} onChange={changeRepeat} options={REPEAT_OPTIONS} />
              </div>

              {repeat && (
                <>
                  {/* The rule as a sentence: the number of days in it, or the day of the month,
                      which is the next copy's. As tall as the number field either way. */}
                  <div className="flex items-center gap-2 min-h-10 text-sm text-gray-200">
                    {repeat === 'days' ? (
                      <>
                        <span>Every</span>
                        <input type="number" className={twMerge(inputClass, 'w-16 h-10 text-center')}
                          value={Number.isNaN(repeatValue) ? '' : repeatValue} min={1}
                          onChange={(e) => setRepeatValue(parseInt(e.target.value))}
                          aria-label="Number of days" />
                        <span>{repeatValue === 1 ? 'day' : 'days'}</span>
                      </>
                    ) : (
                      <span>{monthDay ? `On the ${ordinal(monthDay)} of each month` : 'Monthly'}</span>
                    )}
                  </div>

                  {/* The two kinds: the next copy when this one is due (back to back), or later. */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={labelClass}>Next copy</span>
                    <Segmented compact label="Next copy" value={copyAt} onChange={changeCopyAt} options={COPY_AT_OPTIONS} />
                  </div>
                  {copyAt === 'after' && (
                    <DateField withTime className={inputClass} value={nextCopy} onChange={setNextCopy} aria-label="Next copy" />
                  )}

                  {/* What saving makes next, or what's wrong; the line keeps its place. */}
                  <p className="min-h-4 text-xs leading-4 text-gray-400">
                    {repeatError ? <span className="text-red-300">{repeatError}</span>
                      : copyPreview && <>
                        Made <span className={copyMadeNow ? 'text-amber-300' : 'text-sky-200'}>
                          {copyMadeNow ? 'now' : formatCopyTime(parseUtc(copyPreview.created_at))}
                        </span>
                        {copyPreview.due_datetime && <>
                          {' · due '}<span className="text-sky-200">{formatCopyTime(parseUtc(copyPreview.due_datetime))}</span>
                        </>}
                      </>}
                  </p>
                </>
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

          {/* Actions. On phones, finger-sized: Delete and Duplicate as icons, Cancel and Save sharing the rest. */}
          <div className="flex items-center gap-2 px-5 py-3 border-t border-white/10 max-sm:px-3">
            {onDelete && !isNew && (
              <button type="button" onClick={onDelete} aria-label="Delete task"
                className="flex items-center justify-center gap-1.5 text-sm text-red-300 px-2 py-1 rounded hover:bg-red-500/20 cursor-pointer
                  max-sm:w-11 max-sm:h-11 max-sm:px-0 max-sm:rounded-md max-sm:border max-sm:border-red-400/30">
                <FaTrash className="w-3.5 h-3.5 max-sm:w-4 max-sm:h-4" /> <span className="max-sm:hidden">Delete</span>
              </button>
            )}
            {onDuplicate && !isNew && (
              <button type="button" onClick={duplicate} aria-label="Duplicate task"
                className="flex items-center justify-center gap-1.5 text-sm text-gray-200 px-2 py-1 rounded hover:bg-white/10 cursor-pointer
                  max-sm:w-11 max-sm:h-11 max-sm:px-0 max-sm:rounded-md max-sm:border max-sm:border-white/15">
                <FaCopy className="w-3.5 h-3.5 max-sm:w-4 max-sm:h-4" /> <span className="max-sm:hidden">Duplicate</span>
              </button>
            )}
            <div className="flex-1 max-sm:hidden" />
            <Button type="button" onClick={onCancel} color="transparent" glass size="sm"
              className="rounded-md max-sm:flex-1 max-sm:h-11 max-sm:text-base">
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave} color="primary" size="sm"
              className="rounded-md max-sm:flex-1 max-sm:h-11 max-sm:text-base"
              title={isNew ? 'Create' : 'Save'}>
              {isNew ? (isSaving ? 'Creating…' : 'Create') : (isSaving ? 'Saving…' : 'Save')}
            </Button>
          </div>
        </form>
      </GradientBorderWrapper>
    </div>
  );
}
