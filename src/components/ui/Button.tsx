import { ButtonHTMLAttributes, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { GlassBackground } from "./GlassBackground";
import { PresetColor, isPresetColor } from "../../types/colorTypes";
import { colorEnds } from "../../lib/categoryColors";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: PresetColor | (string & {});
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

  if (!glass) {
    const isPreset = isPresetColor(color);

    const presetColorClasses = {
      primary: `
        bg-linear-to-r from-sky-700 to-indigo-800 border-sky-700/50
        hover:from-sky-800 hover:to-indigo-900 hover:border-sky-600
      `,
      secondary: `
        bg-linear-to-r from-violet-700 to-pink-800 border-violet-700/50
        hover:from-violet-800 hover:to-pink-900 hover:border-violet-600
      `,
      success: `
        bg-linear-to-r from-green-700 to-emerald-800 border-green-700/50
        hover:from-green-800 hover:to-emerald-900 hover:border-green-600
      `,
      info: `
        bg-linear-to-r from-gray-800 to-stone-800 border-gray-700/50
        hover:from-gray-700 hover:to-stone-700 hover:border-gray-600
      `,
      warning: `
        bg-linear-to-r from-orange-700 to-amber-800 border-orange-700/50
        hover:from-orange-800 hover:to-amber-900 hover:border-orange-600
      `,
      error: `
        bg-linear-to-r from-red-600 to-rose-700 border-red-600/50
        hover:from-red-800 hover:to-rose-900 hover:border-red-500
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
      : `bg-linear-to-r from-[color:var(--custom-from)] to-[color:var(--custom-to)] border-[color:var(--custom-border)]/50
         hover:from-[color:var(--custom-hover-from)] hover:to-[color:var(--custom-hover-to)] hover:border-[color:var(--custom-hover-border)]`;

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