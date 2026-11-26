"use client";

import { useEffect, useId, useRef } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = "";
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const result = dialog.returnValue;
    dialog.returnValue = "";

    if (result === "confirm") {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
    >
      <div className="p-6">
        <h1 id={titleId} className="text-base font-semibold text-[#121417]">
          {title}
        </h1>
        <p id={descId} className="mt-2 text-sm leading-relaxed text-[#5c6066]">
          {description}
        </p>

        <form
          method="dialog"
          className="mt-6 flex items-center justify-end gap-2.5"
        >
          <button
            type="submit"
            value="cancel"
            autoFocus
            className="min-h-10 rounded-lg border border-black/15 bg-white px-4 py-1.5 text-sm font-medium text-[#121417] hover:bg-[#f5f4f0]"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            value="confirm"
            className="min-h-10 rounded-lg bg-[#b91c1c] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#991b1b]"
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
}
