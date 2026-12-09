import React, { useEffect, useState, useRef } from 'react';
import { RAINBOW_COLOR_GRADIENT } from '../../lib/colors';

type GradientBorderVariant = 'linear' | 'rotate';

interface GradientBorderWrapperProps {
  children: React.ReactNode;
  padding?: string;
  rounding?: string;
  className?: string;
  colors?: readonly string[];
  variant?: GradientBorderVariant;
}

export const GradientBorderWrapper: React.FC<GradientBorderWrapperProps> = ({
  children,
  padding = 'p-[2px]',
  rounding = 'rounded-lg',
  className = '',
  colors = RAINBOW_COLOR_GRADIENT,
  variant = 'linear',
}) => {
  if (variant === 'rotate') {
    return (
      <GradientBorderWrapperRotate className={className} padding={padding} rounding={rounding} colors={colors}>
        {children}
      </GradientBorderWrapperRotate>
    );
  }

  return (
    <div className={`relative border border-black ${padding} ${rounding} ${className}`}>
      <div 
        className={`absolute ${rounding} inset-0`}
        style={{
          background: `linear-gradient(${colors.join(', ')})`,
        }}
      />
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};

export const GradientBorderWrapperRotate: React.FC<GradientBorderWrapperProps> = ({
  children,
  padding = 'p-[2px]',
  rounding = 'rounded-lg',
  className = '',
  colors = RAINBOW_COLOR_GRADIENT,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });
  const [backgroundSize, setBackgroundSize] = useState('0%')
  // The rotating square is larger than the border it shows through. `overflow: hidden` with
  // rounded corners doesn't always clip an animated layer (inside a scrolling panel, browsers
  // may let its corners show past the rounding), so it's also clipped to the same rounded shape.
  const [clipPath, setClipPath] = useState<string | undefined>(undefined);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateDimensions = () => {
      const { width, height } = element.getBoundingClientRect();
      setContainerDimensions({ width, height });
      const radius = getComputedStyle(element).borderRadius;
      setClipPath(radius && radius !== '0px' ? `inset(0 round ${radius})` : 'inset(0)');
    };

    updateDimensions();

    const resizeObserver = new ResizeObserver(updateDimensions);
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (containerDimensions.width === 0 || containerDimensions.height === 0) {
      setBackgroundSize('100%')
      return;
    } 

    const diagonal = Math.sqrt(containerDimensions.width ** 2 + containerDimensions.height ** 2);
    const scale = diagonal / Math.min(containerDimensions.width, containerDimensions.height);
    const bgSize = `${scale * 100}%`;
    setBackgroundSize(bgSize);
  }, [containerDimensions]);

  const createGradient = () => {
    if (colors.length < 2) return colors[0];
    
    const numColors = colors.length;
    const segment = 100 / numColors;
    
    let gradientStops = [];

    for (let i = 0; i <= numColors; i++) {
      const colorIndex = i % numColors;
      const position = i * segment;
      gradientStops.push(`${colors[colorIndex]} ${position}%`);
    }
    
    gradientStops.push(`${colors[0]} 100%`);
    
    return `conic-gradient(from 0deg at 50% 50%, ${gradientStops.join(', ')})`;
  };

  return (
    <div
      ref={containerRef}
      className={`relative isolate border border-black overflow-hidden ${padding} ${rounding} ${className}`}
      style={{ clipPath }}
    >
      <div
        className="absolute gradient-rotate"
        style={{
          background: createGradient(),
          animation: 'rotate 2s linear infinite',
          transformOrigin: 'center center',
          width: backgroundSize,
          height: backgroundSize,
          top: `calc(50% - ${backgroundSize} / 2)`,
          left: `calc(50% - ${backgroundSize} / 2)`,
        }}
      />  
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};
