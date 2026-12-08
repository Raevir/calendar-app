import { useEffect, useState } from "react";
import { isTauri } from "./lib/platform";
import { DesktopNotifications } from "./components/features/DesktopNotifications";
import { Header } from "./components/layout/Header";
import { MobileNav } from "./components/layout/MobileNav";
import { ActivityBar } from "./components/layout/ActivityBar";
import TaskDisplay from "./components/layout/TaskDisplay";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { ModuleToolbar } from "./components/layout/ModuleToolbar";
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

  return (
    // In Rae Hub: the room the hub's bar leaves (the hub's page is a column); on its own: the screen.
    <div className={hub ? 'flex-1' : 'min-h-screen'}>
      {isTauri() && <DesktopNotifications />}

      <ActivityBar />

      {hub ? (
        <ModuleToolbar
          taskDisplayMode={taskDisplayMode}
          setTaskDisplayMode={setTaskDisplayMode}
          showUpcoming={showUpcoming}
          toggleUpcoming={() => hub.host.navigate(viewPath({ mode: taskDisplayMode, upcoming: !showUpcoming }))}
          showGenresModal={showGenresModal}
          showCategoriesModal={showCategoriesModal}
        />
      ) : (
        <>
          <Header
            showGenresModal={showGenresModal}
            showCategoriesModal={showCategoriesModal}
            taskDisplayMode={taskDisplayMode}
            toggleTaskDisplayMode={toggleTaskDisplayMode}
          />

          <MobileNav
            showGenresModal={showGenresModal}
            showCategoriesModal={showCategoriesModal}
            taskDisplayMode={taskDisplayMode}
            toggleTaskDisplayMode={toggleTaskDisplayMode}
          />
        </>
      )}

      {/* On its own: below the collapsed header; on phones clear of the status bar above and the
          navigation bar below. In Rae Hub the toolbar is in the flow, and there's no bottom bar. */}
      <main className={hub
        ? "pt-4 pb-[calc(var(--safe-bottom)+1rem)]"
        : "mt-8 max-sm:mt-0 max-sm:pt-(--safe-top) max-sm:pb-[calc(var(--bottom-nav-h)+var(--safe-bottom)+1rem)]"}>

        <TaskDisplay
          displayMode={taskDisplayMode}
        />

        {isCategoriesModalOpen && (
          <CategoriesModal
            hideModal={() => setIsCategoriesModalOpen(false)}
          />
        )}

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
