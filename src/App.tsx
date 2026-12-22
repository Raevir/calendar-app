import { useEffect, useState } from "react";
import { isTauri } from "./lib/platform";
import { DesktopNotifications } from "./components/features/DesktopNotifications";
import { Header } from "./components/layout/Header";
import { MobileNav } from "./components/layout/MobileNav";
import { ActivityBar } from "@reavir/ui";
import TaskDisplay from "./components/layout/TaskDisplay";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { NewTaskModal } from "./components/features/NewTaskModal";
import { useToast } from "./contexts/ToastContext";
import { useData } from "./contexts/DataContext";
import { describeError } from "./api/errors";
import { useHub } from "./module/HubContext";
import { parseView, viewPath } from "./module/views";

type DisplayMode = 'grid' | 'calendar';

function App() {
  const [localDisplayMode, setLocalDisplayMode] = useState<DisplayMode>('grid');
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);

  const { showToast } = useToast();
  const { showUpcoming, setShowUpcoming } = useData();

  // In Rae Hub the view is the address (src/module/views.ts), so Back and reloading keep it; on its
  // own the calendar keeps it in state, as before.
  const hub = useHub();
  const view = hub ? parseView(hub.path) : null;
  const taskDisplayMode = view ? view.mode : localDisplayMode;
  const setTaskDisplayMode = (mode: DisplayMode) => {
    if (hub) hub.host.navigate(viewPath({ mode, upcoming: showUpcoming }));
    else setLocalDisplayMode(mode);
  };
  const toggleTaskDisplayMode = () => setTaskDisplayMode(taskDisplayMode === 'grid' ? 'calendar' : 'grid');

  // The address decides whether Upcoming is shown; DataContext fetches what it shows.
  useEffect(() => {
    if (view && view.upcoming !== showUpcoming) setShowUpcoming(view.upcoming);
  }, [view?.upcoming]);

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      // F1: the other view.
      if (e.key === 'F1') {
        e.preventDefault();
        e.stopPropagation();
        toggleTaskDisplayMode();
        return;
      }

      // Ctrl+1/2/3 (autostart) are the hub's in Rae Hub; only the calendar on its own handles them.
      if (hub) return;

      // Ctrl+1/2/3: autostart, which only the desktop app has
      if (e.ctrlKey && ['1', '2', '3'].includes(e.key) && !isTauri()) {
        e.preventDefault();
        e.stopPropagation();
        showToast('Autostart is only available in the desktop app');
        return;
      }
      const autostart = () => import("@tauri-apps/plugin-autostart");

      if (e.ctrlKey && e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        try {
          await (await autostart()).enable();
          showToast('Autostart on', { type: 'success' });
        } catch (error) {
          showToast(`Couldn't turn on autostart: ${describeError(error)}`, { type: 'error' });
        }
      }

      else if (e.ctrlKey && e.key === '2') {
        e.preventDefault();
        e.stopPropagation();
        try {
          const enabled = await (await autostart()).isEnabled();
          showToast(`Autostart is ${enabled ? 'on' : 'off'}`);
        } catch (error) {
          showToast(`Couldn't check autostart: ${describeError(error)}`, { type: 'error' });
        }
      }

      else if (e.ctrlKey && e.key === '3') {
        e.preventDefault();
        e.stopPropagation();
        try {
          await (await autostart()).disable();
          showToast('Autostart off', { type: 'success' });
        } catch (error) {
          showToast(`Couldn't turn off autostart: ${describeError(error)}`, { type: 'error' });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [taskDisplayMode, hub, showUpcoming]);

  const showGenresModal = () => setIsGenresModalOpen(true);
  const showCategoriesModal = () => setIsCategoriesModalOpen(true);
  const toggleHubUpcoming = () => hub!.host.navigate(viewPath({ mode: taskDisplayMode, upcoming: !showUpcoming }));

  return (
    // In Rae Hub: the room the hub's bar leaves (the hub's page is a column); on its own: the screen.
    <div className={hub ? 'flex-1' : 'min-h-screen'}>
      {/* On its own; in Rae Hub the hub starts them (module/background.ts). */}
      {isTauri() && !hub && <DesktopNotifications />}

      {/* On its own: the loading line along the top (below the status bar on phones). In Rae Hub, the
          hub draws it for every module. */}
      {!hub && <ActivityBar className="inset-x-0 top-0 max-sm:top-(--cal-safe-top)" />}

      {/* The same on its own and in Rae Hub: the pull-down header on desktop, the bottom bar on
          phones (each hides itself at the other size). In Rae Hub the header sits below the hub's
          bar, and Upcoming goes through the address. */}
      <Header
        showGenresModal={showGenresModal}
        showCategoriesModal={showCategoriesModal}
        taskDisplayMode={taskDisplayMode}
        toggleTaskDisplayMode={toggleTaskDisplayMode}
        toggleUpcoming={hub ? toggleHubUpcoming : undefined}
      />

      <MobileNav
        showGenresModal={showGenresModal}
        showCategoriesModal={showCategoriesModal}
        taskDisplayMode={taskDisplayMode}
        toggleTaskDisplayMode={toggleTaskDisplayMode}
        toggleUpcoming={hub ? toggleHubUpcoming : undefined}
      />

      {/* Below the collapsed header; on phones clear of the status bar above (on its own; in Rae Hub
          the hub's bar is there) and of the bottom bar below. */}
      <main className={`mt-8 max-sm:mt-0 max-sm:pb-[calc(var(--bottom-nav-h)+var(--safe-bottom)+1rem)]
        ${hub ? "max-sm:pt-4" : "max-sm:pt-(--safe-top)"}`}>

        <TaskDisplay
          displayMode={taskDisplayMode}
        />

        {isCategoriesModalOpen && (
          <CategoriesModal
            hideModal={() => setIsCategoriesModalOpen(false)}
          />
        )}

        {/* Open while creating a task (Create in the header or the bottom bar). */}
        <NewTaskModal />

        {isGenresModalOpen && (
          <GenresModal
            hideModal={() => setIsGenresModalOpen(false)}
          />
        )}
      </main>
    </div>
  );
}

export default App;
