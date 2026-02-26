import { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'transparent',
  size?: 'xs'| 'sm' | 'md' | 'lg',
  className?: string,
  children?: ReactNode,
}

export function Button({
  color = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const colors = {
    primary: 'bg-linear-to-r from-sky-700 to-indigo-800 hover:from-sky-800 hover:to-indigo-900',
    secondary: 'bg-linear-to-r from-purple-700 to-pink-800 hover:from-purple-800 hover:to-pink-900',
    success: 'bg-linear-to-r from-green-700 to-emerald-800 hover:from-green-800 hover:to-emerald-900',
    info: 'bg-linear-to-r from-gray-800 to-stone-800 hover:from-gray-700 hover:to-stone-700',
    warning: 'bg-linear-to-r from-orange-700 to-amber-800 hover:from-orange-800 hover:to-amber-900',
    error: 'bg-linear-to-r from-red-600 to-rose-700 hover:from-red-800 hover:to-rose-900',
    transparent: 'bg-transparent',
  };
  
  const sizes = {
    xs: 'px-2 py-1 text-xs',
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg'
  };

  return (
    <button
      className={`
        ${colors[color]}
        ${sizes[size]}
        text-white text-shadow-sm/30
        border border-slate-800
        rounded font-medium cursor-pointer
        transition-colors duration-200
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
}