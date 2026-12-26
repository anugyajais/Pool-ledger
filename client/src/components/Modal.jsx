import { useEffect, useId, useRef } from 'react';

/**
 * The browser's own <dialog>, opened with showModal(): it traps focus, closes with Escape,
 * and gives focus back to the button that opened it. Its content is only rendered while open,
 * so each opening starts fresh.
 */
export default function Modal({ open, onClose, title, canClose = true, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // Escape cannot close a dialog while it is saving, so its result and errors stay visible.
      onCancel={(event) => {
        if (!canClose) event.preventDefault();
      }}
      // Tailwind resets margins, so m-auto puts the dialog back in the middle of the screen.
      className="m-auto max-h-[90vh] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-lg border border-stone-200 bg-white p-0 text-stone-900 backdrop:bg-stone-900/40"
    >
      {open && (
        <div className="p-5">
          <h2 id={titleId} className="text-lg font-semibold break-words">
            {title}
          </h2>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
