import { Button } from "../ui/Button";
import { FilterBar } from "../features/FilterBar";
import { NotificationsButton } from "../features/NotificationsButton";
import {
  FaCirclePlus,
  FaIcons,
  FaGamepad,
  FaTable,
  FaCalendarDays,
  FaChevronDown,
  FaRightFromBracket,
} from "react-icons/fa6";
import { TbCalendarRepeat } from "react-icons/tb";
import { useState, useEffect } from "react";
import { useData } from "../../contexts/DataContext";
import { useAuth } from "../../contexts/AuthContext";
import { Spinner } from "../ui/Spinner";
import { useShownWhile } from "../../lib/activity";

interface HeaderProps {
  showGenresModal: () => void;
  showCategoriesModal: () => void;
  taskDisplayMode: 'grid' | 'calendar';
  toggleTaskDisplayMode: () => void;
  /** Turns Upcoming on or off; in Rae Hub through the address. Default: straight in DataContext. */
  toggleUpcoming?: () => void;
}

/**
 * Desktop: a thin strip with a chevron that pulls down every control (F2 does the same). On its
 * own it is at the top of the screen; in Rae Hub, at the top beside the hub's rail (--cal-frame-left).
 */
export function Header({
  showGenresModal,
  showCategoriesModal,
  taskDisplayMode,
  toggleTaskDisplayMode,
  toggleUpcoming,
}: HeaderProps) {
  const [isHeaderExpanded, setIsHeaderExpanded] = useState<boolean>(false);

  const { createTask, showUpcoming, setShowUpcoming, isCreating } = useData();
  const toggleShowUpcoming = toggleUpcoming ?? (() => setShowUpcoming(!showUpcoming));
  const showCreating = useShownWhile(isCreating);
  const { session, signOut } = useAuth();

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        e.stopPropagation();
        setIsHeaderExpanded(!isHeaderExpanded)
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isHeaderExpanded]);

  return (
    <header className="max-sm:hidden fixed top-(--cal-frame-top) left-(--cal-frame-left) right-0 z-100 flex flex-col bg-black/50 backdrop-blur-sm border-b border-gray-800">
      {/* Chevron Button */}
      <div className="relative h-8 flex justify-center">
        <button
          onClick={() => {setIsHeaderExpanded(!isHeaderExpanded)}}
          className="absolute -bottom-4 group bg-gray-900/90 backdrop-blur-sm border border-gray-700 rounded-full p-2 hover:border-gray-500 transition-all duration-300 hover:scale-110 z-10"
        >
          <FaChevronDown 
            className={`
              w-4 h-4 text-gray-400 group-hover:text-white
              transition-all duration-500 ease-in-out
              ${isHeaderExpanded ? 'rotate-180' : 'rotate-0'}
            `}
          />
        </button>
      </div>

      {/* Expandable */}
      <div
        className={`
          overflow-hidden transition-all duration-500 ease-in-out
          ${isHeaderExpanded ? 'max-h-[85dvh] overflow-y-auto opacity-100' : 'max-h-0 opacity-0'}
        `}
      >
        <div className="px-6 py-4">
          {/* Upper Bar */}
          <div className="flex flex-wrap gap-2 sm:gap-3 justify-end items-center mt-2 mb-3">
            <Button
              color='info'
              onClick={() => {
                toggleTaskDisplayMode();
                setIsHeaderExpanded(false);
              }}
            >
              <div className="p-1">
                {taskDisplayMode === 'grid' ? (
                  <FaTable />
                ) : (
                  <FaCalendarDays />
                )}
              </div>
            </Button>

            <Button
              color={showUpcoming ? 'secondary' : 'info'}
              onClick={() => {
                toggleShowUpcoming();
                setIsHeaderExpanded(false);
              }}
              className="mr-auto"
              title="Show the tasks that recurring tasks will create next"
            >
              <div className='flex items-center gap-2'>
                <TbCalendarRepeat />
                Upcoming
              </div>
            </Button>

            <Button
              color='success'
              disabled={isCreating}
              className='disabled:opacity-100 disabled:cursor-wait'
              onClick={() => {
                createTask();
                setIsHeaderExpanded(false);
              }}
            >
              <div className='flex items-center gap-2'>
                {showCreating ? <Spinner label="Creating task" /> : <FaCirclePlus />}
                Create
              </div>
            </Button>

            <Button
              color='primary'
              onClick={() => {
                showCategoriesModal();
                setIsHeaderExpanded(false);
              }}
            >
              <div className='flex items-center gap-2'>
                <FaIcons />
                Categories
              </div>
            </Button>

            <Button
              color='primary'
              onClick={() => {
                showGenresModal();
                setIsHeaderExpanded(false);
              }}
            >
              <div className='flex items-center gap-2'>
                <FaGamepad />
                Genres
              </div>
            </Button>

            <NotificationsButton onDone={() => setIsHeaderExpanded(false)} />

            <Button
              color='info'
              onClick={signOut}
              title={`Signed in as ${session.user.email}`}
            >
              <div className='flex items-center gap-2 whitespace-nowrap'>
                <FaRightFromBracket />
                Sign out
              </div>
            </Button>
          </div>
          
          {/* Lower Bar */}
          <FilterBar />
        </div>
      </div>
    </header>
  );
}