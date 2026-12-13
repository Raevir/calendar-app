import { ElementType, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { PresetColor, isPresetColor } from "../../types/colorTypes";
import { colorEnds } from "../../lib/categoryColors";

interface GlassBackground<T extends ElementType> {
  as?: T;
  color?: PresetColor | (string & {});
  glass?: boolean;
  className?: string;
  children?: ReactNode;
}

export function GlassBackground<T extends ElementType = "div">({
  as,
  color = 'primary',
  className = '',
  children,
  ...props
}: GlassBackground<T>) {
  const Component = as || "div";

  const base = `
    border
    ring-1 ring-black/30
    text-white font-medium
    rounded-lg
    transition-all duration-200
    backdrop-blur-[5px]
    backdrop-saturate-120
    shadow-[0_4px_30px_rgba(0,0,0,0.1)]
  `;

  const isPreset = isPresetColor(color);

  const presetColorClasses = {
    primary: `
      bg-linear-to-r from-sky-700/60 to-indigo-800/60 border-sky-700/80
      hover:from-sky-800/70 hover:to-indigo-900/70 hover:border-sky-600/90
    `,
    secondary: `
      bg-linear-to-r from-violet-700/60 to-pink-800/60 border-violet-700/80
      hover:from-violet-800/70 hover:to-pink-900/70 hover:border-violet-600/90
    `,
    success: `
      bg-linear-to-r from-green-700/60 to-emerald-800/60 border-green-700/80
      hover:from-green-800/70 hover:to-emerald-900/70 hover:border-green-600/90
    `,
    info: `
      bg-linear-to-r from-gray-800/60 to-stone-800/60 border-gray-700/80
      hover:from-gray-700/70 hover:to-stone-700/70 hover:border-gray-600/90
    `,
    warning: `
      bg-linear-to-r from-orange-700/60 to-amber-800/60 border-orange-700/80
      hover:from-orange-800/70 hover:to-amber-900/70 hover:border-orange-600/90
    `,
    error: `
      bg-linear-to-r from-red-600/60 to-rose-700/60 border-red-600/80
      hover:from-red-800/70 hover:to-rose-900/70 hover:border-red-500/90
    `,
    transparent: `
      bg-white/5 border-white/20
      hover:bg-white/15 hover:border-white/40
    `,
  }

  const [from, to] = colorEnds(color);
  const customStyle = !isPreset ? {
    '--custom-from': from,
    '--custom-to': to,
    '--custom-hover-from': from,
    '--custom-hover-to': to,
    '--custom-border': from,
    '--custom-hover-border': from,
  } as React.CSSProperties : {};

  const colorClassName = isPreset
    ? presetColorClasses[color]
    : `bg-linear-to-r from-[color:var(--custom-from)]/60 to-[color:var(--custom-to)]/60 border-[color:var(--custom-border)]/80
      hover:from-[color:var(--custom-hover-from)]/70 hover:to-[color:var(--custom-hover-to)]/70 hover:border-[color:var(--custom-hover-border)]/90`;

  return (
    <Component
      className={twMerge(
        base,
        colorClassName,
        className
      )}
      style={customStyle}
      {...props}
    >
      {children}
    </Component>
  );
}