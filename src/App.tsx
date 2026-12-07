import { useEffect, useState } from "react";
import { isTauri } from "./lib/platform";
import { DesktopNotifications } from "./components/features/DesktopNotifications";
import { Header } from "./components/layout/Header";
import { MobileNav } from "./components/layout/MobileNav";
import { ActivityBar } from "./components/layout/ActivityBar";
import TaskDisplay from "./components/layout/TaskDisplay";
import { CategoriesModal } from "./components/layout/CategoriesModal";
import { GenresModal } from "./components/layout/GenresModal";
import { useToast } from "./contexts/ToastContext";
import { describeError } from "./api/errors";

import "./App.css";

function App() {
  const [taskDisplayMode, setTaskDisplayMode] = useState<'grid' | 'calendar'>('grid');
  const [isGenresModalOpen, setIsGenresModalOpen] = useState<boolean>(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState<boolean>(false);

  const { showToast } = useToast();

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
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
      
      else if (e.key === 'F1') {
        e.preventDefault();
        e.stopPropagation();
        setTaskDisplayMode(taskDisplayMode === 'grid' ? 'calendar' : 'grid');
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [taskDisplayMode]);

  return (
    <div className='min-h-screen'>
      {isTauri() && <DesktopNotifications />}

      <ActivityBar />

      <Header
        showGenresModal={() => setIsGenresModalOpen(true)}
        showCategoriesModal={() => setIsCategoriesModalOpen(true)}
        taskDisplayMode={taskDisplayMode}
        toggleTaskDisplayMode={() => setTaskDisplayMode(taskDisplayMode === 'grid' ? 'calendar' : 'grid')}
      />

      <MobileNav
        showGenresModal={() => setIsGenresModalOpen(true)}
        showCategoriesModal={() => setIsCategoriesModalOpen(true)}
        taskDisplayMode={taskDisplayMode}
        toggleTaskDisplayMode={() => setTaskDisplayMode(taskDisplayMode === 'grid' ? 'calendar' : 'grid')}
      />

      {/* On phones: clear of the status bar above and the navigation bar below. */}
      <main className="mt-8 max-sm:mt-0 max-sm:pt-(--safe-top) max-sm:pb-[calc(var(--bottom-nav-h)+var(--safe-bottom)+1rem)]">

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
