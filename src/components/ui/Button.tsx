import { ButtonHTMLAttributes, ReactNode } from "react";
import { GlassBackground } from "./GlassBackground";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: 
    | "primary"
    | "secondary"
    | "success"
    | "info"
    | "warning"
    | "error"
    | "transparent";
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
  const colors = {
    primary: `
      bg-linear-to-r from-sky-700 to-indigo-800
      hover:from-sky-800 hover:to-indigo-900
      border-sky-700/50 hover:border-sky-600
    `,
    secondary: `
      bg-linear-to-r from-purple-700 to-pink-800
      hover:from-purple-800 hover:to-pink-900
      border-purple-700/50 hover:border-purple-600
      `,
    success: `
      bg-linear-to-r from-green-700 to-emerald-800
      hover:from-green-800 hover:to-emerald-900
      border-green-700/50 hover:border-green-600
    `,
    info: `
      bg-linear-to-r from-gray-800 to-stone-800
      hover:from-gray-700 hover:to-stone-700
      border-gray-700/50 hover:border-gray-600
    `,
    warning: `
      bg-linear-to-r from-orange-700 to-amber-800
      hover:from-orange-800 hover:to-amber-900
      border-orange-700/50 hover:border-orange-600
    `,
    error: `
      bg-linear-to-r from-red-600 to-rose-700
      hover:from-red-800 hover:to-rose-900
      border-red-600/50 hover:border-red-500
    `,
    transparent: `
      bg-transparent
      hover:backdrop-blur-none
      border-white/20 hover:border-white/40
    `
  };

  const sizes = {
    xs: 'px-2 py-1 text-xs',
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg',
  };

  const base = `
    ${sizes[size]}
    border
    text-white font-medium
    rounded-lg
    cursor-pointer
    transition-color duration-200
    disabled:opacity-50 disabled:cursor-not-allowed
  `;

  return glass ? (
    <GlassBackground
      as="button"
      color={color}
      className={`${sizes[size]} cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
      {...props}
    >
      <div className='outline-black'>
        {children}
      </div>
    </GlassBackground>
  ) : (
    <button
      className={`${base} ${colors[color]}`}
      {...props}
    >
      <div className='outline-black'>
        {children}
      </div>
    </button>
  );
}