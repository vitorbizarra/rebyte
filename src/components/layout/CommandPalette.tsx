import { type KeyboardEvent, useEffect, useRef, useState } from "react";

export interface Command {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

/** Mounted only while open. The native dialog handles focus trapping and Escape. */
export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = commands.filter((c) => words.every((w) => c.label.toLowerCase().includes(w)));

  const execute = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    command.run();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      execute(matches[selected]);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (selected + step + matches.length) % matches.length;
      setSelected(next);
      document.getElementById(`command-${matches[next]?.id}`)?.scrollIntoView({ block: "nearest" });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      onKeyDown={onKeyDown}
      className="mx-auto mt-[14vh] w-[min(34rem,90vw)] rounded-sm border border-line bg-surface p-0 text-ink backdrop:bg-bg/70"
    >
      <label className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span aria-hidden="true" className="font-bold text-accent">
          &gt;
        </span>
        <input
          autoFocus
          role="combobox"
          aria-label="Search commands"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={matches[selected] && `command-${matches[selected].id}`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          placeholder="Type a command"
          spellCheck={false}
          className="w-full bg-transparent text-base caret-accent outline-none select-text placeholder:text-muted"
        />
      </label>
      <ul id="command-list" role="listbox" aria-label="Commands" className="max-h-80 overflow-y-auto p-2">
        {matches.map((command, index) => (
          <li
            key={command.id}
            id={`command-${command.id}`}
            role="option"
            aria-selected={index === selected}
            onPointerMove={() => setSelected(index)}
            onClick={() => execute(command)}
            className="flex justify-between rounded-sm px-2 py-1.5 text-muted aria-selected:bg-elevated aria-selected:text-ink"
          >
            {command.label}
            {command.hint && <kbd className="text-xs leading-5 text-muted">{command.hint}</kbd>}
          </li>
        ))}
        {matches.length === 0 && <li className="px-2 py-1.5 text-muted">No matching command</li>}
      </ul>
    </dialog>
  );
}
