// The card's look, shared by the task grid, the "upcoming" preview and the image cropper's preview.
// It only displays a task; every action is optional and comes from the caller.
import { ReactNode, useRef, useState } from "react";
import { TbCalendarRepeat } from "react-icons/tb";
import {
  FaArrowRotateLeft,
  FaCheck,
  FaCircleCheck,
  FaCircleExclamation,
  FaImage,
  FaPenToSquare,
  FaRegClock,
  FaTriangleExclamation,
} from "react-icons/fa6";
import { Task } from "../../types/taskTypes";
import { parseUtc, formatDisplay, getRelativeTime } from "../../lib/time";
import { describeRecurrence, nextOccurrence, formatShortDate } from "../../lib/recurrence";
import { parseColors, DEFAULT_COLOR_GRADIENT, RAINBOW_COLOR_GRADIENT } from "../../lib/colors";
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { GlassBackground } from "../ui/GlassBackground";
import { Button } from "../ui/Button";
import { iconUrl } from "../../api/images";
import { useShownWhile } from "../../lib/activity";
import { Spinner } from "../ui/Spinner";

export interface TaskCardActions {
  onEdit: () => void;
  onChangeImage: () => void;
  onToggleComplete: () => void;
  /** Marking done or not done is being saved. */
  completing?: boolean;
  /** A new background picked from the card is being saved. */
  savingImage?: boolean;
}

interface TaskCardViewProps {
  task: Task;
  now: number;
  /** Background image URL, if any. */
  imageUrl?: string | null;
  /** A blurred stand-in for the background, shown until `imageUrl` is there. */
  placeholderUrl?: string | null;
  /** Buttons for editing and completing; without them the card is display-only. */
  actions?: TaskCardActions;
  /** Shown in place of the Done button when there are no actions (e.g. "Upcoming"). */
  badge?: string;
  /**
   * Which layout to draw: the one for the screen it's on (default), or always the phone's or the
   * desktop's, e.g. to preview a background in both.
   */
  layout?: CardLayout;
}

export type CardLayout = 'auto' | 'phone' | 'desktop';

/**
 * Classes that differ between the layouts: on the screen's own layout (`auto`, switching below
 * Tailwind's sm breakpoint), or fixed to one of them. Written out in full for Tailwind to find.
 */
const LAYOUT_CLASSES = {
  wrapper: { auto: 'max-sm:w-full', phone: 'w-full', desktop: '' },
  card: {
    auto: 'w-75 h-75 max-sm:w-full max-sm:h-auto',
    phone: 'w-full h-auto',
    desktop: 'w-75 h-75',
  },
  cardWithImage: { auto: 'max-sm:min-h-56', phone: 'min-h-56', desktop: '' },
  iconButton: {
    auto: 'w-7 h-7 rounded-md max-sm:w-11 max-sm:h-11 max-sm:rounded-lg',
    phone: 'w-11 h-11 rounded-lg',
    desktop: 'w-7 h-7 rounded-md',
  },
  status: {
    auto: 'h-7 text-xs rounded-md max-sm:h-11 max-sm:text-sm max-sm:rounded-lg',
    phone: 'h-11 text-sm rounded-lg',
    desktop: 'h-7 text-xs rounded-md',
  },
  actions: { auto: 'gap-1 max-sm:gap-1.5', phone: 'gap-1.5', desktop: 'gap-1' },
  doneButton: {
    auto: 'h-7 rounded-md max-sm:h-11 max-sm:rounded-lg max-sm:px-3',
    phone: 'h-11 rounded-lg px-3',
    desktop: 'h-7 rounded-md',
  },
} satisfies Record<string, Record<CardLayout, string>>;

const DAY_MS = 24 * 60 * 60 * 1000;

const STATUS_STYLES: Record<string, string> = {
  success: 'bg-green-600/30 border-green-500/70 text-green-100',
  error: 'bg-red-600/40 border-red-500/80 text-red-50',
  warning: 'bg-amber-500/30 border-amber-400/80 text-amber-50',
  info: 'bg-white/10 border-white/25 text-gray-100',
};

const textShadow = '[text-shadow:0px_0px_4px_rgba(0,0,0,0.9),1px_1px_2px_rgba(0,0,0,0.9)]';

function IconButton({ title, onClick, layout, disabled = false, children }: {
  title: string;
  onClick: () => void;
  layout: CardLayout;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`${LAYOUT_CLASSES.iconButton[layout]} flex items-center justify-center bg-black/50 border border-white/20 hover:border-white/60 hover:bg-black/70 cursor-pointer disabled:cursor-wait`}
    >
      {children}
    </button>
  );
}

export function TaskCardView({ task, now, imageUrl = null, placeholderUrl = null, actions, badge, layout = 'auto' }: TaskCardViewProps) {
  const completed = !!task.completed_datetime;
  const dueMs = task.due_datetime ? parseUtc(task.due_datetime).getTime() : null;
  const pastDue = !completed && dueMs !== null && dueMs < now;
  const soonDue = !completed && dueMs !== null && dueMs >= now && dueMs - now <= 3 * DAY_MS;
  const missing = [!task.category && 'category', !task.genre && 'activity'].filter(Boolean);

  // Urgent dates start as "in 4h", others as an exact date; clicking the status switches.
  const [relative, setRelative] = useState(pastDue || soonDue);

  const status = (() => {
    if (completed) {
      const at = task.completed_datetime!;
      return { tone: 'success', icon: <FaCircleCheck />, label: relative ? `Done ${getRelativeTime(at, now)} ago` : `Done ${formatDisplay(at)}` };
    }
    if (!task.due_datetime) return { tone: 'info', icon: <FaRegClock />, label: 'No due date' };
    const due = task.due_datetime;
    if (pastDue) {
      return { tone: 'error', icon: <FaTriangleExclamation />, label: relative ? `Overdue ${getRelativeTime(due, now)}` : `Overdue · ${formatDisplay(due)}` };
    }
    return {
      tone: soonDue ? 'warning' : 'info',
      icon: <FaRegClock />,
      label: relative ? `Due in ${getRelativeTime(due, now)}` : `Due ${formatDisplay(due)}`,
    };
  })();

  const statusTooltip = [
    task.due_datetime && `Due: ${formatDisplay(task.due_datetime)}`,
    task.completed_datetime && `Completed: ${formatDisplay(task.completed_datetime)}`,
    task.created_at && `Created: ${formatDisplay(task.created_at)}`,
    'Click to switch between relative and exact time',
  ].filter(Boolean).join('\n');

  const recurrenceText = describeRecurrence(task);
  const next = nextOccurrence(task, now);
  // Overdue, due soon or missing info: a rotating rainbow border, as on the original card.
  const needsAttention = missing.length > 0 || pastDue || soonDue;
  const colors = needsAttention ? RAINBOW_COLOR_GRADIENT
    : task.genre ? parseColors(task.genre.colors) : DEFAULT_COLOR_GRADIENT;
  const hasImage = !!(imageUrl || placeholderUrl);
  // Fade in only an image that arrives after the card appeared; one it starts with (already
  // loaded before) is simply there.
  const initialImageUrl = useRef(imageUrl);
  const fadeImageIn = !!placeholderUrl && imageUrl !== initialImageUrl.current;
  const showCompleting = useShownWhile(!!actions?.completing);
  const showSavingImage = useShownWhile(!!actions?.savingImage);

  return (
    <GradientBorderWrapper padding="p-[6px]" variant={needsAttention ? 'rotate' : 'linear'} colors={colors} className={LAYOUT_CLASSES.wrapper[layout]}>
      <div
        className={`flex flex-col relative text-white border border-black bg-gray-950 rounded-lg overflow-hidden
          ${LAYOUT_CLASSES.card[layout]} ${hasImage ? LAYOUT_CLASSES.cardWithImage[layout] : ''}`}
      >
        {/* Background: the blurred preview at once, then the image fading in over it once loaded. */}
        {placeholderUrl && (
          <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${placeholderUrl}")` }} />
        )}
        {imageUrl && (
          <div
            key={imageUrl}
            aria-hidden
            className={`absolute inset-0 bg-cover bg-center ${fadeImageIn ? 'motion-safe:animate-[fade-in_400ms_ease-out]' : ''}`}
            style={{ backgroundImage: `url("${imageUrl}")` }}
          />
        )}

        {/* Header: icon and title (full width) */}
        <div className="relative flex items-start gap-3 px-4 pt-4">
          {/* On a background image, a dark fade behind the title keeps it readable over busy
              pictures or text in the image; it runs a little past the header and fades out. */}
          {hasImage && (
            <div
              aria-hidden
              className="absolute inset-x-0 top-0 -bottom-6 pointer-events-none bg-linear-to-b from-black/85 via-black/60 to-transparent"
            />
          )}
          {task.genre?.icon && (
            <img
              src={iconUrl(task.genre.icon)}
              alt={task.genre.name}
              title={task.genre.name}
              loading="lazy"
              decoding="async"
              className="relative w-10 h-10 shrink-0 border-2 border-black rounded object-contain"
            />
          )}
          <div
            title={task.title}
            className={`relative flex-1 min-w-0 line-clamp-4 text-lg font-bold leading-tight ${textShadow}
              ${completed ? 'line-through decoration-2 text-gray-300' : ''}`}
          >
            {task.title || <span className="italic text-gray-400">Untitled</span>}
          </div>

        </div>

        {/* Body */}
        <div className={`relative flex-1 min-h-0 flex flex-col gap-2 px-4 pt-2 overflow-hidden ${completed ? 'opacity-50' : ''}`}>
          {task.description && (
            <div
              title={task.description}
              className={`text-sm text-gray-200 line-clamp-3 w-fit ${hasImage ? 'bg-black/60 rounded px-2 py-1' : ''}`}
            >
              {task.description}
            </div>
          )}

          <div className="mt-auto flex flex-col gap-2 pb-2">
            {recurrenceText && (
              <div
                className={`flex items-center gap-1.5 text-xs text-sky-200 w-fit ${hasImage ? 'bg-black/60 rounded px-2 py-1' : ''}`}
                title="Repeats: a new copy is created on this schedule"
              >
                <TbCalendarRepeat className="w-4 h-4 shrink-0" />
                <span>
                  {recurrenceText}
                  {next && <> · next {formatShortDate(next, now)}</>}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {task.category && (
                <GlassBackground as="span" color={task.category.color} className="text-xs px-2 py-0.5 rounded-md">
                  <span className="outline-black">{task.category.name}</span>
                </GlassBackground>
              )}
              {task.genre && (
                <GlassBackground as="span" color="info" className="text-xs px-2 py-0.5 rounded-md">
                  <span className="outline-black">{task.genre.name}</span>
                </GlassBackground>
              )}
              {missing.length > 0 && actions && (
                <button
                  onClick={actions.onEdit}
                  title={`Missing ${missing.join(' and ')}. Click to edit.`}
                  className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-md border border-amber-400/70 bg-amber-500/20 text-amber-200 cursor-pointer hover:bg-amber-500/30"
                >
                  <FaCircleExclamation className="w-3 h-3" /> Needs info
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer: status, then image / edit / done */}
        <div className="relative flex items-center justify-between gap-2 px-3 py-2 border-t border-white/10 bg-black/50">
          <button
            onClick={() => setRelative(r => !r)}
            title={statusTooltip}
            className={`flex items-center gap-1.5 min-w-0 ${LAYOUT_CLASSES.status[layout]} font-medium px-2 border cursor-pointer ${STATUS_STYLES[status.tone]} ${(pastDue || soonDue) ? 'motion-safe:animate-[bounce_1.5s_ease-in-out_infinite]' : ''}`}
          >
            <span className="shrink-0">{status.icon}</span>
            <span className="truncate">{status.label}</span>
          </button>

          {actions ? (
            <div className={`flex items-center ${LAYOUT_CLASSES.actions[layout]} shrink-0`}>
              <IconButton
                title={showSavingImage ? 'Saving image…' : hasImage ? 'Change image' : 'Add image'}
                onClick={actions.onChangeImage}
                layout={layout}
                disabled={actions.savingImage}
              >
                {showSavingImage ? <Spinner label="Saving image" /> : <FaImage className="w-3.5 h-3.5" />}
              </IconButton>
              <IconButton title="Edit" onClick={actions.onEdit} layout={layout}>
                <FaPenToSquare className="w-3.5 h-3.5" />
              </IconButton>
              <Button
                onClick={actions.onToggleComplete}
                disabled={actions.completing}
                color="transparent"
                glass
                size="xs"
                title={completed ? 'Mark as not done' : 'Mark as done'}
                className={`shrink-0 ${LAYOUT_CLASSES.doneButton[layout]} disabled:opacity-100 disabled:cursor-wait`}
              >
                <span className="flex items-center gap-1.5">
                  {showCompleting
                    ? <><Spinner label="Saving" /> {completed ? 'Undo' : 'Done'}</>
                    : completed ? <><FaArrowRotateLeft /> Undo</> : <><FaCheck /> Done</>}
                </span>
              </Button>
            </div>
          ) : badge ? (
            <GlassBackground color="secondary" className="flex items-center h-7 text-xs px-2 rounded-md shrink-0">
              <span className="outline-black">{badge}</span>
            </GlassBackground>
          ) : null}
        </div>
      </div>
    </GradientBorderWrapper>
  );
}
