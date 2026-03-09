import { ButtonHTMLAttributes, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { GlassBackground } from "./GlassBackground";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: 
    | "primary"
    | "secondary"
    | "success"
    | "info"
    | "warning"
    | "error"
    | "transparent"
    | (string & {});
  size?: 'xs' | 'sm' | 'md' | 'lg';
  glass?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Button({
  color = 'primary',
  size = 'md',
  glass = false,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const sizes = {
    xs: 'px-2 py-1 text-xs',
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg',
  };

  const baseButton = `
    ${sizes[size]}
    cursor-pointer
    disabled:opacity-50 disabled:cursor-not-allowed
    text-white font-medium
    rounded-lg
    transition-all duration-200
    border
  `;

  const presetColors = {
    primary: { from: 'sky-700', to: 'indigo-800', hoverFrom: 'sky-800', hoverTo: 'indigo-900', border: 'sky-700', hoverBorder: 'sky-600' },
    secondary: { from: 'purple-700', to: 'pink-800', hoverFrom: 'purple-800', hoverTo: 'pink-900', border: 'purple-700', hoverBorder: 'purple-600' },
    success: { from: 'green-700', to: 'emerald-800', hoverFrom: 'green-800', hoverTo: 'emerald-900', border: 'green-700', hoverBorder: 'green-600' },
    info: { from: 'gray-800', to: 'stone-800', hoverFrom: 'gray-700', hoverTo: 'stone-700', border: 'gray-700', hoverBorder: 'gray-600' },
    warning: { from: 'orange-700', to: 'amber-800', hoverFrom: 'orange-800', hoverTo: 'amber-900', border: 'orange-700', hoverBorder: 'orange-600' },
    error: { from: 'red-600', to: 'rose-700', hoverFrom: 'red-800', hoverTo: 'rose-900', border: 'red-600', hoverBorder: 'red-500' },
    transparent: { from: 'transparent', to: 'transparent', hoverFrom: 'transparent', hoverTo: 'transparent', border: 'white', hoverBorder: 'white' },
  };

  if (!glass) {
    const isPreset = color in presetColors;
    
    const customStyle = !isPreset ? {
      '--button-from': color,
      '--button-to': color,
      '--button-hover-from': color,
      '--button-hover-to': color,
      '--button-border': color,
      '--button-hover-border': color,
    } as React.CSSProperties : {};

    const colorClassName = isPreset
      ? {
          primary: 'bg-linear-to-r from-sky-700 to-indigo-800 hover:from-sky-800 hover:to-indigo-900 border-sky-700/50 hover:border-sky-600',
          secondary: 'bg-linear-to-r from-purple-700 to-pink-800 hover:from-purple-800 hover:to-pink-900 border-purple-700/50 hover:border-purple-600',
          success: 'bg-linear-to-r from-green-700 to-emerald-800 hover:from-green-800 hover:to-emerald-900 border-green-700/50 hover:border-green-600',
          info: 'bg-linear-to-r from-gray-800 to-stone-800 hover:from-gray-700 hover:to-stone-700 border-gray-700/50 hover:border-gray-600',
          warning: 'bg-linear-to-r from-orange-700 to-amber-800 hover:from-orange-800 hover:to-amber-900 border-orange-700/50 hover:border-orange-600',
          error: 'bg-linear-to-r from-red-600 to-rose-700 hover:from-red-800 hover:to-rose-900 border-red-600/50 hover:border-red-500',
          transparent: 'bg-transparent hover:backdrop-blur-none border-white/20 hover:border-white/40',
        }[color as keyof typeof presetColors]
      : 'bg-linear-to-r from-[color:var(--button-from)] to-[color:var(--button-to)] hover:from-[color:var(--button-hover-from)] hover:to-[color:var(--button-hover-to)] border-[color:var(--button-border)]/50 hover:border-[color:var(--button-hover-border)]';

    return (
      <button
        className={twMerge(
          baseButton,
          colorClassName,
          className
        )}
        style={customStyle}
        {...props}
      >
        <div className='outline-black'>
          {children}
        </div>
      </button>
    );
  }

  return (
    <GlassBackground
      as="button"
      color={color}
      className={twMerge(
        sizes[size],
        'cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
      {...props}
    >
      <div className='outline-black'>
        {children}
      </div>
    </GlassBackground>
  );
}