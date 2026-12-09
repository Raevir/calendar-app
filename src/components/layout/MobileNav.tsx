// The phone layout's navigation: a bar at the bottom of the screen, within thumb reach, in place
// of the desktop header. Filters and the less used actions open in bottom sheets.
import { ReactNode, useState } from "react";
import {
  FaCalendarDays,
  FaCirclePlus,
  FaEllipsis,
  FaFilter,
  FaGamepad,
  FaIcons,
  FaRightFromBracket,
  FaTable,
} from "react-icons/fa6";
import { TbCalendarRepeat } from "react-icons/tb";
import { useData } from "../../contexts/DataContext";
import { useAuth } from "../../contexts/AuthContext";
import { FilterState } from "../../types/filterTypes";
import { FilterBar } from "../features/FilterBar";
import { NotificationsButton } from "../features/NotificationsButton";
import { BottomSheet } from "./BottomSheet";
import { Spinner } from "../ui/Spinner";
import { useShownWhile } from "../../lib/activity";

interface MobileNavProps {
  taskDisplayMode: 'grid' | 'calendar';
  toggleTaskDisplayMode: () => void;
  showGenresModal: () => void;
  showCategoriesModal: () => void;
  /** Turns Upcoming on or off; in Rae Hub through the address. Default: straight in DataContext. */
  toggleUpcoming?: () => void;
}

/** How many filters differ from the defaults the Reset button restores. */
export function activeFilterCount(filters: FilterState) {
  return [
    filters.category_ids?.length,
    filters.genre_ids?.length,
    filters.completed !== 'incompleted',
    filters.recurring !== 'all',
    filters.keyword?.trim(),
  ].filter(Boolean).length;
}

function NavButton({ label, active = false, badge, onClick, children }: {
  label: string;
  active?: boolean;
  badge?: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`relative flex-1 h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium
        ${active ? 'text-sky-300' : 'text-gray-400'} active:bg-white/5`}
    >
      <span className="text-xl">{children}</span>
      {label}
      {!!badge && (
        <span className="absolute top-1.5 left-1/2 ml-2 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-black text-[10px] leading-4 font-bold">
          {badge}
        </span>
      )}
    </button>
  );
}

export function SheetRow({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full h-14 flex items-center gap-4 px-2 rounded-lg text-left text-base active:bg-white/10"
    >
      <span className="w-6 text-lg text-gray-300 flex justify-center">{icon}</span>
      {label}
    </button>
  );
}

export function MobileNav({
  taskDisplayMode,
  toggleTaskDisplayMode,
  showGenresModal,
  showCategoriesModal,
  toggleUpcoming,
}: MobileNavProps) {
  const [sheet, setSheet] = useState<'filters' | 'more' | null>(null);
  const { createTask, showUpcoming, setShowUpcoming, filters, isCreating } = useData();
  const toggleShowUpcoming = toggleUpcoming ?? (() => setShowUpcoming(!showUpcoming));
  const showCreating = useShownWhile(isCreating);
  const closeSheet = () => setSheet(null);
  const filterCount = activeFilterCount(filters);

  return (
    <>
      {/* Keeps the status bar readable over content scrolling under it (in Rae Hub the hub's bar
          does that, and --cal-safe-top is 0). */}
      <div className="sm:hidden fixed inset-x-0 top-0 h-(--cal-safe-top) z-100 bg-[#020618]/85 backdrop-blur-md" />

      <nav className="sm:hidden fixed inset-x-0 bottom-0 z-100 pb-(--safe-bottom) bg-gray-950/85 backdrop-blur-md border-t border-white/10">
        <div className="h-(--bottom-nav-h) flex items-stretch">
          <NavButton
            label={taskDisplayMode === 'grid' ? 'Calendar' : 'Tasks'}
            onClick={toggleTaskDisplayMode}
          >
            {taskDisplayMode === 'grid' ? <FaCalendarDays /> : <FaTable />}
          </NavButton>

          <NavButton label="Upcoming" active={showUpcoming} onClick={toggleShowUpcoming}>
            <TbCalendarRepeat />
          </NavButton>

          <div className="flex-1 flex items-center justify-center">
            <button
              onClick={() => createTask()}
              disabled={isCreating}
              aria-label={isCreating ? "Creating task" : "Create task"}
              className="w-14 h-14 -mt-5 rounded-full flex items-center justify-center text-white text-2xl
                bg-linear-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-900/50 border-4 border-[#020618] active:scale-95 transition-transform"
            >
              {showCreating ? <Spinner className="w-6 h-6" label="Creating task" /> : <FaCirclePlus />}
            </button>
          </div>

          <NavButton label="Filters" badge={filterCount} active={sheet === 'filters'} onClick={() => setSheet('filters')}>
            <FaFilter />
          </NavButton>

          <NavButton label="More" active={sheet === 'more'} onClick={() => setSheet('more')}>
            <FaEllipsis />
          </NavButton>
        </div>
      </nav>

      {sheet === 'filters' && (
        <BottomSheet title="Filters" onClose={closeSheet}>
          <FilterBar />
        </BottomSheet>
      )}

      {sheet === 'more' && (
        <BottomSheet title="More" onClose={closeSheet}>
          <MoreMenu onClose={closeSheet} showCategoriesModal={showCategoriesModal} showGenresModal={showGenresModal} />
        </BottomSheet>
      )}
    </>
  );
}

/** The less used actions, in the phone's More sheet. */
export function MoreMenu({ onClose, showCategoriesModal, showGenresModal }: {
  onClose: () => void;
  showCategoriesModal: () => void;
  showGenresModal: () => void;
}) {
  const { session, signOut } = useAuth();

  return (
    <div className="flex flex-col">
      <SheetRow icon={<FaIcons />} label="Categories" onClick={() => { onClose(); showCategoriesModal(); }} />
      <SheetRow icon={<FaGamepad />} label="Genres" onClick={() => { onClose(); showGenresModal(); }} />
      <NotificationsButton variant="row" onDone={onClose} />
      <div className="border-t border-white/10 mt-2 pt-2">
        <SheetRow icon={<FaRightFromBracket />} label="Sign out" onClick={signOut} />
        <p className="px-2 pt-1 text-xs text-gray-500 truncate">Signed in as {session.user.email}</p>
      </div>
    </div>
  );
}
