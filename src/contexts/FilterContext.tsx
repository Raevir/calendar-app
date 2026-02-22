import { createContext, useContext, useState, ReactNode } from "react";
import { FilterState, FilterContextType } from "../types/filterTypes";

const FilterContext = createContext<FilterContextType | undefined>(undefined);

export const FilterProvider = ({
  children
} : {
  children: ReactNode;
}) => {
  const [filterState, setFilterState] = useState<FilterState>({
    category: 'all',
    genre: 'all',
    status: 'incomplete'
  });

  const updateFilter = (key: keyof FilterState, value: string) => {
    setFilterState(prev => ({ ...prev, [key]: value }));
  }

  const clearFilters = () => {
    setFilterState({
      category: 'all',
      genre: 'all',
      status: 'all'
    })
  }

  const hasActiveFilters = filterState.category !== 'all'
                          || filterState.genre !== 'all'
                          || filterState.status !== 'all'

  return (
    <FilterContext.Provider value={{
      filterState,
      updateFilter,
      clearFilters,
      hasActiveFilters
    }}>
      {children}
    </FilterContext.Provider>
  )
}

export const useFilters = () => {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within a FilterProvider');
  }
  return context;
}