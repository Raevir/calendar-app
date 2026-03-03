import { Button } from "../ui/Button";
import { FilterBar } from "../features/FilterBar";
import {
  FaCirclePlus,
  FaIcons,
  FaGamepad
} from "react-icons/fa6";

interface HeaderProps {
  onCreateTask: () => void;
  showGenresModal: () => void;
  showCategoriesModal: () => void;
}

export function Header({
  onCreateTask,
  showGenresModal,
  showCategoriesModal
}: HeaderProps) {

  return (
    <header className="flex flex-col gap-2 bg-black/50 backdrop-blur-sm border-b border-gray-800 px-6 py-4">
      {/* Upper Bar */}
      <div className="flex justify-between items-center mb-3">
        <h1 className="text-xl font-bold text-white">Calendar App</h1>
        <div className="flex gap-3">
          <Button
            color='success'
            onClick={() => onCreateTask()}
          >
            <div className='flex items-center gap-2'>
              <FaCirclePlus />
              Create
            </div>
          </Button>

          <Button
            color='primary'
            onClick={() => showCategoriesModal()}
            className='flex items-center gap-2'
          >
            <div className='flex items-center gap-2'>
              <FaIcons />
              Categories
            </div>
          </Button>

          <Button
            color='primary'
            onClick={() => showGenresModal()}
            className='flex items-center gap-2'
          >
            <div className='flex items-center gap-2'>
              <FaGamepad />
              Genres
            </div>
          </Button>
        </div>
      </div>
      {/* Lower Bar */}
      <FilterBar />
    </header>
  );
}