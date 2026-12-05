"use client";

import { ReactNode, RefObject, useEffect, useRef } from "react";
import { FiX } from "react-icons/fi";

// Escape closes only the top-most open dialog (e.g. the file picker, not the form under it).
function useEscape(ref: RefObject<HTMLElement>, onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const open = document.querySelectorAll('[aria-modal="true"]');
      if (open[open.length - 1] === ref.current) onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [ref, onClose, active]);
}

/** Centered dialog. */
export function Modal({
  title, onClose, children, footer, wide = false, busy = false,
}: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEscape(ref, onClose, !busy);
  return (
    <div ref={ref} className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-zinc-900/40 backdrop-blur-[1px]" onClick={() => !busy && onClose()} />
      <div className={`relative flex max-h-[90vh] w-full flex-col rounded-xl bg-white shadow-2xl ${wide ? "max-w-5xl" : "max-w-lg"}`}>
        <header className="flex items-center justify-between border-b border-zinc-200 px-5 py-3">
          <h2 className="font-semibold text-zinc-900">{title}</h2>
          <button onClick={onClose} disabled={busy} className="rounded p-1 text-zinc-500 hover:bg-zinc-100" aria-label="Close">
            <FiX />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

/** Panel that slides in from the right (used for add / edit forms). */
export function Drawer({
  title, onClose, children, footer, busy = false,
}: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEscape(ref, onClose, !busy);
  return (
    <div ref={ref} className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-zinc-900/30" onClick={() => !busy && onClose()} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-3xl flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
          <button onClick={onClose} disabled={busy} className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100" aria-label="Close">
            <FiX size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-6 py-3">{footer}</footer>}
      </aside>
    </div>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel = "Delete", onConfirm, onClose, busy = false,
}: { title: string; message: ReactNode; confirmLabel?: string; onConfirm: () => void; onClose: () => void; busy?: boolean }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>{busy ? "Working…" : confirmLabel}</Button>
        </>
      }
    >
      <div className="text-sm text-zinc-700">{message}</div>
    </Modal>
  );
}

export function Button({
  variant = "primary", className = "", ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "outline" }) {
  const styles = {
    primary: "bg-zinc-900 text-white hover:bg-zinc-700",
    outline: "bg-white text-zinc-800 ring-1 ring-zinc-300 hover:bg-zinc-50",
    ghost: "text-zinc-700 hover:bg-zinc-100",
    danger: "bg-red-600 text-white hover:bg-red-500",
  }[variant];
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    />
  );
}
