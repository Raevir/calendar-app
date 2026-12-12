import { Button } from "../ui/Button";
import { FilterBar } from "../features/FilterBar";
import { NotificationsButton } from "../features/NotificationsButton";
import {
  FaCirclePlus,
  FaIcons,
  FaGamepad,
  FaTable,
  FaCalendarDays,
  FaRightFromBracket,
} from "react-icons/fa6";
import { TbCalendarRepeat } from "react-icons/tb";
import { useState } from "react";
import { useData } from "../../contexts/DataContext";
import { useAuth } from "../../contexts/AuthContext";
import { Spinner } from "../ui/Spinner";
import { PullDownPanel, useShownWhile } from "@reavir/ui";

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
  const { user, signOut } = useAuth();

  return (
    <PullDownPanel open={isHeaderExpanded} onOpenChange={setIsHeaderExpanded} className="top-(--cal-frame-top) left-(--cal-frame-left)" label="Controls and filters">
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
              title={`Signed in as ${user.email}`}
            >
              <div className='flex items-center gap-2 whitespace-nowrap'>
                <FaRightFromBracket />
                Sign out
              </div>
            </Button>
          </div>
          
          {/* Lower Bar */}
          <FilterBar />
    </PullDownPanel>
  );
}