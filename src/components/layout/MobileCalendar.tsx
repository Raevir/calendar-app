// The calendar on phones: a compact month with a dot per task, and the selected day's tasks
// listed underneath as cards. Swipe the month sideways to change it.
import { useEffect, useRef } from "react";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa6";
import { useData } from "../../contexts/DataContext";
import { Task } from "../../types/taskTypes";
import { dateKey, parseUtc } from "../../lib/time";
import { TasksGrid } from "./TasksGrid";
import { ListRefreshing } from "../ui/Spinner";

interface MobileCalendarProps {
  monthMatrix: (Date | null)[][];
  currentYear: number;
  currentMonth: number;
  tasksByDate: Map<string, Task[]>;
  listKey: string;
  readOnly: boolean;
  prevMonth: () => void;
  nextMonth: () => void;
  goToday: () => void;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const MAX_DOTS = 4;
const SWIPE_PX = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Dot colour: done, overdue, due within 3 days, or later. */
function dotClass(task: Task, now: number) {
  if (task.completed_datetime) return "bg-green-400";
  const due = parseUtc(task.due_datetime!).getTime();
  if (due < now) return "bg-red-500";
  if (due - now <= 3 * DAY_MS) return "bg-amber-400";
  return "bg-sky-300";
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function MobileCalendar({
  monthMatrix,
  currentYear,
  currentMonth,
  tasksByDate,
  listKey,
  readOnly,
  prevMonth,
  nextMonth,
  goToday,
}: MobileCalendarProps) {
  const { selectedDay, setSelectedDay, now } = useData();
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // A day is always selected here, so new tasks get its date; cleared on leaving the calendar,
  // so the task list's Create goes back to its default.
  useEffect(() => {
    if (!selectedDay) setSelectedDay(new Date());
    return () => setSelectedDay(null);
  }, []);

  const day = selectedDay ?? new Date();
  const dayTasks = tasksByDate.get(dateKey(day)) ?? [];
  const today = new Date();

  const changeMonth = (step: -1 | 1) => (step < 0 ? prevMonth() : nextMonth());

  return (
    <div className="px-3 pt-3">
      {/* Month and navigation */}
      <div className="flex items-center gap-1 mb-2">
        <h2 className="flex-1 text-xl font-bold">
          {new Date(currentYear, currentMonth).toLocaleString(undefined, { month: "long", year: "numeric" })}
        </h2>
        <button
          onClick={() => { goToday(); setSelectedDay(new Date()); }}
          className="h-11 px-4 rounded-full border border-white/15 text-sm font-medium active:bg-white/10"
        >
          Today
        </button>
        <button onClick={() => changeMonth(-1)} aria-label="Previous month" className="w-11 h-11 flex items-center justify-center rounded-full active:bg-white/10">
          <FaChevronLeft />
        </button>
        <button onClick={() => changeMonth(1)} aria-label="Next month" className="w-11 h-11 flex items-center justify-center rounded-full active:bg-white/10">
          <FaChevronRight />
        </button>
      </div>

      {/* Month grid */}
      <div
        onTouchStart={(e) => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) changeMonth(dx < 0 ? 1 : -1);
        }}
      >
        <div className="grid grid-cols-7 text-center text-xs font-medium text-gray-500 mb-1">
          {WEEKDAYS.map((d, i) => <div key={i}>{d}</div>)}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {monthMatrix.flat().filter((d): d is Date => d !== null).map((date) => {
            const tasks = tasksByDate.get(dateKey(date)) ?? [];
            const inMonth = date.getMonth() === currentMonth;
            const isSelected = sameDay(date, day);
            const isToday = sameDay(date, today);

            return (
              <button
                key={date.toISOString()}
                onClick={() => setSelectedDay(date)}
                aria-label={`${date.toDateString()}, ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
                aria-pressed={isSelected}
                className={`h-13 mx-0.5 flex flex-col items-center justify-start pt-1.5 gap-1 rounded-xl transition-colors
                  ${isSelected ? "bg-sky-500/25 ring-1 ring-sky-400" : "active:bg-white/10"}
                  ${inMonth ? "" : "opacity-35"}`}
              >
                <span
                  className={`w-7 h-7 flex items-center justify-center rounded-full text-sm
                    ${isToday ? "bg-linear-to-br from-sky-500 to-violet-600 font-bold text-white" : ""}`}
                >
                  {date.getDate()}
                </span>
                <span className="flex gap-0.5 h-1.5">
                  {tasks.slice(0, MAX_DOTS).map(task => (
                    <span key={task.id} className={`w-1.5 h-1.5 rounded-full ${dotClass(task, now)}`} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day */}
      <div className="mt-4 pt-3 border-t border-white/10">
        <div className="flex items-baseline justify-between">
          <h3 className="text-base font-semibold">
            {day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          </h3>
          <span className="flex items-center gap-2 text-sm text-gray-400">
            <ListRefreshing />
            {dayTasks.length} {dayTasks.length === 1 ? "task" : "tasks"}
          </span>
        </div>

        {dayTasks.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">Nothing due. Tap + to add a task on this day.</p>
        ) : (
          <div className="-mx-3">
            <TasksGrid key={`${listKey}-${dateKey(day)}`} tasks={dayTasks} readOnly={readOnly} />
          </div>
        )}
      </div>
    </div>
  );
}
