// The calendar's controls in Rae Hub, where the hub's bar replaces its header and bottom bar: one
// compact row at the top of its content, staying below the hub's bar while the page scrolls. The
// same on phones and desktop; Filters and More open bottom sheets on phones, panels on desktop.
import { ReactNode, useEffect, useRef, useState } from "react";
import { FaCalendarDays, FaCirclePlus, FaEllipsis, FaFilter, FaTable } from "react-icons/fa6";
import { TbCalendarRepeat } from "react-icons/tb";
import { useData } from "../../contexts/DataContext";
import { useShownWhile } from "../../lib/activity";
import { useIsPhone } from "../../lib/useIsPhone";
import { FilterBar } from "../features/FilterBar";
import { Spinner } from "../ui/Spinner";
import { BottomSheet } from "./BottomSheet";
import { activeFilterCount, MoreMenu } from "./MobileNav";

interface ModuleToolbarProps {
  taskDisplayMode: 'grid' | 'calendar';
  setTaskDisplayMode: (mode: 'grid' | 'calendar') => void;
  showUpcoming: boolean;
  toggleUpcoming: () => void;
  showGenresModal: () => void;
  showCategoriesModal: () => void;
}

function ToolButton({ label, active = false, badge, onClick, className = "", children }: {
  label: string;
  active?: boolean;
  badge?: number;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      title={label}
      className={`relative flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium
        ${active ? "bg-white/10 text-sky-300" : "text-gray-300 hover:bg-white/5 hover:text-white"} ${className}`}
    >
      <span className="text-base">{children}</span>
      <span className="max-sm:sr-only">{label}</span>
      {!!badge && (
        <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-black text-[10px] leading-4 font-bold">
          {badge}
        </span>
      )}
    </button>
  );
}

export function ModuleToolbar({
  taskDisplayMode,
  setTaskDisplayMode,
  showUpcoming,
  toggleUpcoming,
  showGenresModal,
  showCategoriesModal,
}: ModuleToolbarProps) {
  const [panel, setPanel] = useState<'filters' | 'more' | null>(null);
  const { createTask, filters, isCreating } = useData();
  const showCreating = useShownWhile(isCreating);
  const isPhone = useIsPhone();
  const closePanel = () => setPanel(null);
  const toggle = (which: 'filters' | 'more') => setPanel(current => (current === which ? null : which));

  // Desktop's More menu closes on a click outside it or Escape (bottom sheets do this themselves).
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (panel !== 'more' || isPhone) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) closePanel();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); closePanel(); }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [panel, isPhone]);

  return (
    <>
      <div className="sticky top-(--cal-frame-top) z-30 border-b border-white/10 bg-[#020618]/95">
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-1 px-2 sm:px-4">
          {/* The two views, as a switch. */}
          <div className="flex rounded-lg bg-white/5 p-0.5" role="group" aria-label="View">
            <ToolButton label="Tasks" active={taskDisplayMode === 'grid'} onClick={() => setTaskDisplayMode('grid')} className="h-9">
              <FaTable />
            </ToolButton>
            <ToolButton label="Calendar" active={taskDisplayMode === 'calendar'} onClick={() => setTaskDisplayMode('calendar')} className="h-9">
              <FaCalendarDays />
            </ToolButton>
          </div>

          <ToolButton label="Upcoming" active={showUpcoming} onClick={toggleUpcoming}>
            <TbCalendarRepeat />
          </ToolButton>

          <div className="ml-auto flex items-center gap-1">
            <ToolButton label="Filters" active={panel === 'filters'} badge={activeFilterCount(filters)} onClick={() => toggle('filters')}>
              <FaFilter />
            </ToolButton>

            <div ref={moreRef} className="relative">
              <ToolButton label="More" active={panel === 'more'} onClick={() => toggle('more')}>
                <FaEllipsis />
              </ToolButton>
              {panel === 'more' && !isPhone && (
                <div className="absolute right-0 top-full mt-1 w-72 rounded-xl border border-white/10 bg-gray-900 p-2 text-gray-100 shadow-xl">
                  <MoreMenu onClose={closePanel} showCategoriesModal={showCategoriesModal} showGenresModal={showGenresModal} />
                </div>
              )}
            </div>

            <button
              onClick={() => createTask()}
              disabled={isCreating}
              aria-label={isCreating ? "Creating task" : "Create task"}
              title="Create task"
              className="ml-1 flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white
                bg-linear-to-br from-emerald-500 to-teal-600 active:scale-95 transition-transform disabled:cursor-wait"
            >
              {showCreating ? <Spinner label="Creating task" /> : <FaCirclePlus />}
              <span className="max-sm:sr-only">Create</span>
            </button>
          </div>
        </div>

        {/* Desktop: the filters open under the toolbar, like the standalone header's. */}
        {panel === 'filters' && !isPhone && (
          <div className="mx-auto max-w-6xl px-4 pb-3">
            <FilterBar />
          </div>
        )}
      </div>

      {isPhone && panel === 'filters' && (
        <BottomSheet title="Filters" onClose={closePanel}>
          <FilterBar />
        </BottomSheet>
      )}

      {isPhone && panel === 'more' && (
        <BottomSheet title="More" onClose={closePanel}>
          <MoreMenu onClose={closePanel} showCategoriesModal={showCategoriesModal} showGenresModal={showGenresModal} />
        </BottomSheet>
      )}
    </>
  );
}
