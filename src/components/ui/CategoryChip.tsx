import { TaskCategory } from "../../types/taskTypes";
import { GlassBackground } from "./GlassBackground";

/** A category in its colour: on the cards, and in the dropdowns. */
export function CategoryChip({ category, className = "text-xs" }: { category: TaskCategory; className?: string }) {
  return (
    <GlassBackground as="span" color={category.color} className={`min-w-0 px-2 py-0.5 rounded-md ${className}`}>
      <span className="block truncate outline-black">{category.name}</span>
    </GlassBackground>
  );
}
