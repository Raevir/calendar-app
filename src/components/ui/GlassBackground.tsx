import { ElementType, ReactNode } from "react";

interface GlassBackground<T extends ElementType> {
  as?: T;
  color?: 
    | "primary"
    | "secondary"
    | "success"
    | "info"
    | "warning"
    | "error"
    | "transparent";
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

  const colors = {
    primary: `
      bg-sky-500/60 hover:bg-sky-500/70
      border-sky-400/80 hover:border-sky-300/90
      ring-1 ring-sky-300/90
    `,
    secondary: `
      bg-purple-500/60 hover:bg-purple-500/70
      border-purple-400/80 hover:border-purple-300/90
      ring-1 ring-purple-300/90
    `,
    success: `
      bg-green-500/60 hover:bg-green-500/50
      border-green-400/80 hover:border-green-300/90
      ring-1 ring-green-300/90
    `,
    info: `
      bg-gray-500/60 hover:bg-gray-500/70
      border-gray-400/80 hover:border-gray-300/90
      ring-1 ring-gray-300/90
    `,
    warning: `
      bg-orange-500/60 hover:bg-orange-500/70
      border-orange-400/80 hover:border-orange-300/90
      ring-1 ring-orange-300/90
    `,
    error: `
      bg-red-500/60 hover:bg-red-500/70
      border-red-400/80 hover:border-red-300/90
      ring-1 ring-red-300/90
    `,
    transparent: `
      bg-white/20 hover:bg-white/30
      border-white/30 hover:border-white/50
      ring-1 ring-black/30
    `,
  };

  const base = `
    border
    text-white font-medium
    rounded-lg
    transition-color duration-200
    backdrop-blur-[5px]
    backdrop-saturate-120
    shadow-[0_4px_30px_rgba(0,0,0,0.1)]
  `;

  return (
    <Component
      className={`
        ${base}
        ${colors[color]}
        ${className}
      `}
      {...props}
    >
      {children}
    </Component>
  );
}
