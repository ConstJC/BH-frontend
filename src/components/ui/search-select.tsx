"use client";

import * as React from "react";
import { Check, ChevronDown, SearchX } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchSelectOption {
  value: string;
  label: string;
  /** Secondary line, also searchable. */
  description?: string;
}

interface SearchSelectProps {
  options: SearchSelectOption[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

/**
 * Searchable single-select for lookup data (tenants, units, invoices…).
 * Fixed enums (status, type) should stay as a plain <select>.
 * Closed: shows the selected label. Open: type to filter, ↑/↓ to move,
 * Enter to pick, Esc to close. `required` works natively because the input
 * holds the selected label while closed.
 */
export function SearchSelect({
  options,
  value,
  onChange,
  id,
  placeholder = "Select…",
  emptyText = "No matches found",
  disabled,
  required,
  className,
}: SearchSelectProps) {
  const listId = React.useId();
  const listRef = React.useRef<HTMLUListElement>(null);
  const [open, setOpen] = React.useState(false);
  // null = not typing: input shows the selected label and the list is unfiltered.
  const [query, setQuery] = React.useState<string | null>(null);
  const [active, setActive] = React.useState(0);

  const selected = options.find((o) => o.value === value);

  const filtered = React.useMemo(() => {
    const q = (query ?? "").trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label} ${o.description ?? ""}`.toLowerCase().includes(q),
    );
  }, [options, query]);

  React.useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function openList() {
    if (disabled) return;
    setOpen(true);
    const i = filtered.findIndex((o) => o.value === value);
    setActive(i >= 0 ? i : 0);
  }

  function close() {
    setOpen(false);
    setQuery(null);
  }

  function pick(option: SearchSelectOption) {
    onChange(option.value);
    close();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      if (!filtered.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + filtered.length) % filtered.length);
    } else if (e.key === "Enter" && open) {
      e.preventDefault(); // don't submit the surrounding form
      if (filtered[active]) pick(filtered[active]);
    } else if (e.key === "Escape" && open) {
      e.stopPropagation(); // keep an enclosing slide-over open
      close();
    } else if (e.key === "Tab") {
      close();
    }
  }

  return (
    <div
      className={cn("relative", className)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        autoComplete="off"
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        value={query ?? selected?.label ?? ""}
        onFocus={(e) => {
          e.currentTarget.select();
          openList();
        }}
        onClick={openList}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          "flex h-10 w-full truncate rounded-md border border-slate-200 bg-white py-2 pl-3 pr-9 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400",
          "hover:border-slate-300 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30",
          "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400",
        )}
      />
      <ChevronDown
        aria-hidden
        className={cn(
          "pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-transform",
          open && "rotate-180",
        )}
      />

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1.5 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <li className="flex items-center gap-2 px-3 py-3 text-sm text-slate-500">
              <SearchX className="h-4 w-4" aria-hidden />
              {emptyText}
            </li>
          ) : (
            filtered.map((option, i) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value || "__empty"}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  data-index={i}
                  // keep focus in the input so the wrapper's onBlur doesn't fire first
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(option)}
                  onMouseMove={() => setActive(i)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm text-slate-700",
                    i === active && "bg-slate-100",
                    isSelected && "font-medium text-primary-700",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{option.label}</span>
                    {option.description && (
                      <span className="block truncate text-xs font-normal text-slate-500">
                        {option.description}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
