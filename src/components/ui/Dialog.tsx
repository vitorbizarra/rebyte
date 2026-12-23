import { type ReactNode, useEffect, useId, useRef } from "react";

interface DialogProps {
  title: string;
  /** What it is about, such as a path. */
  subject?: string;
  /** Keeps Escape from closing it while something is running. */
  locked?: boolean;
  /** Buttons, the safe one first and focused. */
  actions: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/** Mounted only while open. The native dialog handles focus trapping and Escape. */
export function Dialog({ title, subject, locked = false, actions, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onClose();
      }}
      className="m-auto w-[min(34rem,90vw)] border-3 border-double border-line-strong bg-bg p-5 text-ink backdrop:bg-bg/70"
    >
      <h2 id={titleId} className="text-lg font-bold">
        {title}
      </h2>
      {subject && <p className="mt-1 break-all text-muted select-text">{subject}</p>}
      <div className="my-5 space-y-4">{children}</div>
      <div className="flex flex-wrap justify-end gap-2">{actions}</div>
    </dialog>
  );
}
