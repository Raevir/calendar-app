import { FaSpinner } from "react-icons/fa6";
import { useShownWhile } from "../../lib/activity";
import { useData } from "../../contexts/DataContext";

/** A small turning spinner, e.g. inside a button that is saving. */
export function Spinner({ className = "w-3.5 h-3.5", label = "Working" }: { className?: string; label?: string }) {
  return <FaSpinner role="status" aria-label={label} className={`animate-spin motion-reduce:animate-none ${className}`} />;
}

/** A spinner shown while the task list is being refreshed, next to its count. Nothing otherwise. */
export function ListRefreshing({ className }: { className?: string }) {
  const { isRefreshing } = useData();
  return useShownWhile(isRefreshing) ? <Spinner className={className} label="Updating tasks" /> : null;
}
