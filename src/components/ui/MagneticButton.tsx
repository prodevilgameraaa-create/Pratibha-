import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';

interface MagneticCommonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

type MagneticButtonProps =
  | (MagneticCommonProps & {
      to: string;
      href?: never;
      onClick?: () => void;
      type?: never;
      disabled?: never;
    })
  | (MagneticCommonProps & {
      href: string;
      to?: never;
      onClick?: () => void;
      type?: never;
      disabled?: never;
    })
  | (MagneticCommonProps &
      React.ButtonHTMLAttributes<HTMLButtonElement> & {
        to?: never;
        href?: never;
      });

export function MagneticButton({
  children,
  className = '',
  strength = 6,
  to,
  href,
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setOffset({
      x: Math.round(nx * strength * 10) / 10,
      y: Math.round(ny * strength * 10) / 10,
    });
  };

  const handlePointerLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const style: React.CSSProperties = {
    transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
    transition:
      offset.x === 0 && offset.y === 0
        ? 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'transform 80ms ease-out',
  };

  const sharedClasses = `relative inline-flex items-center justify-center gap-2 transition-shadow duration-200 shadow-[0_10px_28px_-10px_rgba(124,58,237,0.55)] hover:shadow-[0_14px_34px_-8px_rgba(34,211,238,0.45)] ${className}`;

  if (to) {
    return (
      <Link
        ref={ref as React.Ref<HTMLAnchorElement>}
        to={to}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={style}
        className={sharedClasses}
      >
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        ref={ref as React.Ref<HTMLAnchorElement>}
        href={href}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={style}
        className={sharedClasses}
      >
        {children}
      </a>
    );
  }

  const buttonRest = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type={buttonRest.type ?? 'button'}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={style}
      className={sharedClasses}
      {...buttonRest}
    >
      {children}
    </button>
  );
}
