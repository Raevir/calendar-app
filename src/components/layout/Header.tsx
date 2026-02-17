import { Button } from "../ui/Button";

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
    <header className="bg-black/50 backdrop-blur-sm border-b border-gray-800 px-6 py-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-white">Calendar App</h1>
          
        <div className="flex gap-3">
          <Button
            color='success'
            onClick={() => onCreateTask()}
            size='md'
            className='flex items-center gap-2'
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l5 5a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-5-5A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            Create
          </Button>

          <Button
            color='info'
            onClick={() => showCategoriesModal()}
            size='md'
            className='flex items-center gap-2'
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l5 5a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-5-5A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            Categories
          </Button>

          <Button
            color='info'
            onClick={() => showGenresModal()}
          >
            Genres
          </Button>
        </div>
      </div>
    </header>
  );
}