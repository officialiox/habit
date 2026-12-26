'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function FormModal({ children, onClose, busy, labelledBy, className = '' }: {
  children: ReactNode;
  onClose: () => void;
  busy: boolean;
  labelledBy: string;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    // Mobile keyboards can shrink the visible area without resizing the layout.
    const viewport = window.visualViewport;
    function fitViewport() {
      if (!viewport || viewport.scale !== 1) return;
      node!.style.height = viewport.height + 'px';
      node!.style.top = viewport.offsetTop + 'px';
    }
    fitViewport();
    viewport?.addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    return () => {
      viewport?.removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      node.close();
    };
  }, [mounted]);

  if (!mounted) return null;
  return createPortal(
    <dialog ref={dialog} aria-labelledby={labelledBy}
      className="form-modal fixed inset-0 z-[100] m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-black/70 p-4 backdrop-blur-sm backdrop:bg-transparent open:flex"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onClick={event => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      <div className={`w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain rounded-xl border border-[#3E1F5E] bg-[#110A1A] p-5 text-[#FAF5FF] shadow-2xl ${className}`}>
        {children}
      </div>
    </dialog>,
    document.body
  );
}
