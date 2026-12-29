"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function AdminModal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-xl bg-surface p-5 text-foreground backdrop:bg-black/60 sm:m-auto sm:max-w-xl sm:rounded-md sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="headline text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-muted">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Asks before something that is hard to undo. */
export function ConfirmDialog({ open, title, children, confirmLabel, busy, onConfirm, onClose }: { open: boolean; title: string; children: ReactNode; confirmLabel: string; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <AdminModal open={open} onClose={onClose} title={title}>
      <div className="text-base text-muted">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className="min-h-11 rounded-sm border border-border px-4 text-[15px] font-semibold transition hover:bg-surface-muted">Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm} className="min-h-11 rounded-sm bg-brand px-4 text-[15px] font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60">
          {confirmLabel}
        </button>
      </div>
    </AdminModal>
  );
}
