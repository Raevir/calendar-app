// The phone layout's navigation, in place of the desktop header: the bar at the bottom of the screen
// (@reavir/ui's BottomNav, as in every module). Calendar and Upcoming are lit while on. Filters and the less used actions open in bottom sheets.
import { ReactNode, useState } from "react";
import { FaGamepad, FaIcons, FaRightFromBracket } from "react-icons/fa6";
import { useData } from "../../contexts/DataContext";
import { useAuth } from "../../contexts/AuthContext";
import { FilterState } from "../../types/filterTypes";
import { FilterBar } from "../features/FilterBar";
import { NotificationsButton } from "../features/NotificationsButton";
import { BottomNav, BottomSheet, FilterNavIcon, NavIcon, useShownWhile } from "@reavir/ui";
import { Spinner } from "../ui/Spinner";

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

      <BottomNav
        label="Calendar"
        items={[
          {
            label: "Calendar",
            active: taskDisplayMode === 'calendar',
            onClick: toggleTaskDisplayMode,
            icon: <NavIcon><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></NavIcon>,
          },
          {
            label: "Upcoming",
            active: showUpcoming,
            onClick: toggleShowUpcoming,
            icon: <NavIcon><path d="M17 3l3 3-3 3M4 11.5V10a4 4 0 0 1 4-4h12M7 21l-3-3 3-3M20 12.5V14a4 4 0 0 1-4 4H4" /></NavIcon>,
          },
          {
            label: isCreating ? "Creating task" : "Create task",
            disabled: isCreating,
            onClick: () => createTask(),
            icon: showCreating ? <Spinner className="size-6" label="Creating task" /> : <NavIcon><path d="M12 5v14M5 12h14" /></NavIcon>,
          },
          { label: "Filters", badge: filterCount, onClick: () => setSheet('filters'), icon: <FilterNavIcon /> },
          { label: "More", onClick: () => setSheet('more'), icon: <NavIcon><path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={2.5} /></NavIcon> },
        ]}
      />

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
  const { user, signOut } = useAuth();

  return (
    <div className="flex flex-col">
      <SheetRow icon={<FaIcons />} label="Categories" onClick={() => { onClose(); showCategoriesModal(); }} />
      <SheetRow icon={<FaGamepad />} label="Genres" onClick={() => { onClose(); showGenresModal(); }} />
      <NotificationsButton variant="row" onDone={onClose} />
      <div className="border-t border-white/10 mt-2 pt-2">
        <SheetRow icon={<FaRightFromBracket />} label="Sign out" onClick={signOut} />
        <p className="px-2 pt-1 text-xs text-gray-500 truncate">Signed in as {user.email}</p>
      </div>
    </div>
  );
}
