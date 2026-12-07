import { useMemo, useState } from "react";
import { Button } from "../ui/Button";
import { useData } from "../../contexts/DataContext";
import { Task } from "../../types/taskTypes";
import { dateKey, parseUtc } from "../../lib/time";
import { 
  FaChevronLeft,
  FaChevronRight,
 } from "react-icons/fa6";
import { TasksModal } from "./TasksModal";
import { TasksGrid } from "./TasksGrid";
import { iconUrl } from "../../api/images";
import { useIsPhone } from "../../lib/useIsPhone";
import { MobileCalendar } from "./MobileCalendar";
import { ListRefreshing } from "../ui/Spinner";

interface TaskDisplayProps {
  displayMode: 'grid' | 'calendar'
}

function buildMonthMatrix(year: number, monthZeroBased: number) {
  const weeks: (Date | null)[][] = [];

  const firstOfMonth = new Date(year, monthZeroBased, 1);
  const firstWeekday = firstOfMonth.getDay();
  const daysToMonday = (firstWeekday + 6) % 7;

  const startDate = new Date(firstOfMonth);
  startDate.setDate(firstOfMonth.getDate() - daysToMonday);

  let cursor = new Date(startDate);

  while (true) {
    const week: (Date | null)[] = [];

    for (let i = 0; i < 7; i++) {
      week.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    weeks.push(week);

    const lastDayInMatrix = weeks[weeks.length - 1][6]!;

    if (
      lastDayInMatrix.getFullYear() > year ||
      (lastDayInMatrix.getFullYear() === year && lastDayInMatrix.getMonth() > monthZeroBased)
    ) {
      break;
    }
  }

  return weeks;
}

export default function TaskDisplay({
  displayMode,
} : TaskDisplayProps) {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const isPhone = useIsPhone();

  const { tasks: currentTasks, upcomingTasks, showUpcoming, selectedDay, setSelectedDay } = useData();
  const tasks = showUpcoming ? upcomingTasks : currentTasks;
  // Remount the cards when switching lists: previews share ids with their source tasks,
  // and cards keep their own state.
  const listKey = showUpcoming ? 'upcoming' : 'current';

  const tasksByDate: Map<string, Task[]> = useMemo(() => {
    const map = new Map<string, Task[]>();

    for (const task of tasks) {
      if (!task.due_datetime) continue;

      const d = parseUtc(task.due_datetime);
      if (isNaN(d.getTime())) continue;

      const key = dateKey(d);

      const arr = map.get(key) ?? [];
      arr.push(task);
      map.set(key, arr);
    }

    for (const arr of map.values()) {
      arr.sort((a, b) => parseUtc(a.due_datetime!).getTime() - parseUtc(b.due_datetime!).getTime());
    }

    return map;
  }, [tasks]);

  const monthMatrix = useMemo(
    () => buildMonthMatrix(currentYear, currentMonth),
    [currentYear, currentMonth]
  );

  function openDay(d: Date) {
    setSelectedDay(d);
    setDayModalOpen(true);
  }

  function closeDay() {
    setDayModalOpen(false);
    setSelectedDay(null);
  }

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentYear((y) => y - 1);
      setCurrentMonth(11);
    } else setCurrentMonth((m) => m - 1);
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentYear((y) => y + 1);
      setCurrentMonth(0);
    } else setCurrentMonth((m) => m + 1);
  }

  function goToday() {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
  }

  if (isPhone) {
    return (
      <div className="text-gray-200">
        {displayMode === "calendar" ? (
          <MobileCalendar
            monthMatrix={monthMatrix}
            currentYear={currentYear}
            currentMonth={currentMonth}
            tasksByDate={tasksByDate}
            listKey={listKey}
            readOnly={showUpcoming}
            prevMonth={prevMonth}
            nextMonth={nextMonth}
            goToday={goToday}
          />
        ) : (
          <>
            <div className="flex items-baseline justify-between px-4 pt-4">
              <h2 className="text-xl font-bold">{showUpcoming ? "Upcoming" : "Tasks"}</h2>
              <span className="flex items-center gap-2 text-sm text-gray-400">
                <ListRefreshing />
                {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
              </span>
            </div>
            {showUpcoming && (
              <p className="px-4 pt-1 text-xs text-gray-400">The next copies your recurring tasks will create.</p>
            )}
            <TasksGrid key={listKey} tasks={tasks} readOnly={showUpcoming} />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="text-gray-200 p-1">
      {/* Upper Banner */}
      <div className="flex items-center justify-between mb-4">
        {displayMode === "calendar" && (
          <div className="flex items-center gap-3">
            <Button
              onClick={goToday}
              size='md'
              className='rounded-full'
              color='transparent'
              glass
            >
              Today
            </Button>

            <Button
              onClick={prevMonth}
              size='sm'
              className='rounded-full p-1'
              color='transparent'
              glass
            >
              <FaChevronLeft />
            </Button>

            <Button
              onClick={nextMonth}
              size='sm'
              className='rounded-full p-1'
              color='transparent'
              glass
            >
              <FaChevronRight />
            </Button>

            <span className='text-2xl font-bold'>
              {new Date(currentYear, currentMonth).toLocaleString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>
        )}
      </div>

      {/* Grid */}
      {displayMode === "grid" && (
        <TasksGrid
          key={listKey}
          tasks={tasks}
          readOnly={showUpcoming}
        />
      )}

      {/* Calendar */}
      {displayMode === "calendar" && (
        <div className="w-full overflow-x-auto">
          <table className="w-full table-fixed border-collapse">
            <thead>
              <tr className="text-gray-400 text-sm">
                {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
                  <th key={d} className="p-2 text-center border-b border-gray-700">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {monthMatrix.map((week, wi) => (
                <tr key={wi} className="align-top">
                  {week.map((day, di) => {
                    if (!day) return (<td key={di} className="p-2 border border-gray-800" />);

                    const key = dateKey(day);
                    const dayTasks = tasksByDate.get(key) ?? [];
                    const isCurrentMonth = day.getMonth() === currentMonth;
                    const isToday = day.toDateString() === new Date().toDateString();

                    return (
                      <td
                        key={di}
                        className={`p-2 border border-gray-800 align-top h-32 transition
                          ${!isCurrentMonth ? "opacity-40 grayscale" : ""}
                          ${isToday && "bg-linear-to-bl from-sky-900/30 via-indigo-900/30 to-violet-900/30"} 
                        `}
                      >
                        <div className="flex justify-center mb-2 text-sm">
                          <Button
                            onClick={() => openDay(day)}
                            disabled={!isCurrentMonth}
                            size='xs'
                            className='rounded-full'
                            color={isToday ? 'primary' : 'transparent'}
                            glass
                          >
                            {day.getDate()}
                          </Button>
                        </div>

                        <div className="flex flex-col gap-1">
                          {dayTasks.map((task) => (
                            <Button
                              onClick={() => openDay(day)}
                              key={task.id}
                              color={task.category?.color}
                              className="px-1 py-0.5 w-full max-w-full"
                            >
                              <div className="flex items-center gap-1 w-full max-w-full overflow-hidden">
                                {task.genre?.icon && (
                                  <img
                                    src={iconUrl(task.genre.icon)}
                                    alt={task.genre.name}
                                    className="w-7 h-7 border border-black rounded-lg object-contain shrink-0"
                                  />
                                )}
                                <span className="truncate min-w-0 flex-1">
                                  {task.title}
                                </span>
                              </div>
                            </Button>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Day Modal */}
      {dayModalOpen && selectedDay && (
        <TasksModal
          key={listKey}
          readOnly={showUpcoming}
          selectedDay={selectedDay}
          tasks={tasksByDate.get(dateKey(selectedDay)) ?? []}
          hideModal={closeDay}
        />
      )}
    </div>
  );
}
