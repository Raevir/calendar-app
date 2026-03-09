import { ElementType, ReactNode } from "react";
import { twMerge } from "tailwind-merge";

interface GlassBackground<T extends ElementType> {
  as?: T;
  color?: 
    | "primary"
    | "secondary"
    | "success"
    | "info"
    | "warning"
    | "error"
    | "transparent"
    | (string & {});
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

  const presetColors = {
    primary: { bg: 'sky-500', border: 'sky-400', hoverBg: 'sky-500', hoverBorder: 'sky-300' },
    secondary: { bg: 'purple-500', border: 'purple-400', hoverBg: 'purple-500', hoverBorder: 'purple-300' },
    success: { bg: 'green-500', border: 'green-400', hoverBg: 'green-500', hoverBorder: 'green-300' },
    info: { bg: 'gray-500', border: 'gray-400', hoverBg: 'gray-500', hoverBorder: 'gray-300' },
    warning: { bg: 'orange-500', border: 'orange-400', hoverBg: 'orange-500', hoverBorder: 'orange-300' },
    error: { bg: 'red-500', border: 'red-400', hoverBg: 'red-500', hoverBorder: 'red-300' },
    transparent: { bg: 'white', border: 'white', hoverBg: 'white', hoverBorder: 'white' },
  };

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

  const isPreset = color in presetColors;
  
  const customStyle = !isPreset ? {
    '--custom-bg': color,
    '--custom-bg-hover': color,
    '--custom-border': color,
    '--custom-border-hover': color,
  } as React.CSSProperties : {};

  const colorClassName = isPreset
    ? {
        primary: 'bg-sky-500/60 hover:bg-sky-500/70 border-sky-400/80 hover:border-sky-300/90',
        secondary: 'bg-purple-500/60 hover:bg-purple-500/70 border-purple-400/80 hover:border-purple-300/90',
        success: 'bg-green-500/60 hover:bg-green-500/70 border-green-400/80 hover:border-green-300/90',
        info: 'bg-gray-500/60 hover:bg-gray-500/70 border-gray-400/80 hover:border-gray-300/90',
        warning: 'bg-orange-500/60 hover:bg-orange-500/70 border-orange-400/80 hover:border-orange-300/90',
        error: 'bg-red-500/60 hover:bg-red-500/70 border-red-400/80 hover:border-red-300/90',
        transparent: 'bg-white/20 hover:bg-white/30 border-white/30 hover:border-white/50',
      }[color as keyof typeof presetColors]
    : 'bg-[color:var(--custom-bg)]/60 hover:bg-[color:var(--custom-bg-hover)]/70 border-[color:var(--custom-border)]/80 hover:border-[color:var(--custom-border-hover)]/90';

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