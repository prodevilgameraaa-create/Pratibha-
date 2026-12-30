import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

let openModalCount = 0;
let previousOverflow = '';

function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (openModalCount === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  openModalCount += 1;
  return () => {
    openModalCount = Math.max(0, openModalCount - 1);
    if (openModalCount === 0) {
      document.body.style.overflow = previousOverflow;
    }
  };
}

export interface ModalPortalProps {
  children: React.ReactNode;
  onClose?: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  role?: 'dialog' | 'alertdialog';
  backdropClassName?: string;
  className?: string;
}

/**
 * Renders a modal directly into document.body at z-[100] so it is always
 * centered in the visible viewport and never trapped beneath the sidebar,
 * sticky header, or any ancestor stacking context.
 */
export function ModalPortal({
  children,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  role = 'dialog',
  backdropClassName = 'bg-black/75 backdrop-blur-sm',
  className = '',
}: ModalPortalProps) {
  useEffect(() => {
    const unlock = lockBodyScroll();
    return unlock;
  }, []);

  useEffect(() => {
    if (!onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role={role}
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden p-3 sm:p-6 ${backdropClassName} ${className}`}
      onMouseDown={(e) => {
        if (onClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
