"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const noop = () => {};

type Option = { value: string; label: string; disabled: boolean };

/** Flattens <option> children (including fragments and mapped arrays). */
function parseOptions(children: React.ReactNode): Option[] {
  const out: Option[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: React.ReactNode;
    };
    if (child.type === React.Fragment) {
      out.push(...parseOptions(props.children));
    } else if (child.type === "option") {
      const label = React.Children.toArray(props.children).join("");
      out.push({
        value: String(props.value ?? label),
        label,
        disabled: Boolean(props.disabled),
      });
    }
  });
  return out;
}

type Position = {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
};

export interface OptionSelectProps
  extends Omit<
    React.SelectHTMLAttributes<HTMLSelectElement>,
    "className" | "size" | "multiple"
  > {
  /** Layout classes for the wrapper (width, margin…). */
  className?: string;
  /** Overrides for the trigger button itself (height, text size…). */
  triggerClassName?: string;
  placeholder?: string;
}

/**
 * Drop-in replacement for a native `<select>` with the same props and
 * `<option>` children, rendered as a modern dropdown. A visually hidden native
 * select stays inside, so `onChange` receives a real change event and
 * `required` / `disabled` / `name` keep working with forms.
 *
 * Use `SearchSelect` instead when the list is lookup data that needs search.
 */
export const OptionSelect = React.forwardRef<
  HTMLSelectElement,
  OptionSelectProps
>(function OptionSelect(
  {
    className,
    triggerClassName,
    placeholder = "Select…",
    children,
    value,
    defaultValue,
    onChange,
    id,
    disabled,
    required,
    name,
    "aria-label": ariaLabel,
    ...rest
  },
  forwardedRef,
) {
  const nativeRef = React.useRef<HTMLSelectElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLUListElement>(null);
  const listId = React.useId();

  const options = parseOptions(children);
  const isControlled = value !== undefined;
  const [internal, setInternal] = React.useState(
    defaultValue !== undefined
      ? String(defaultValue)
      : (options.find((o) => !o.disabled)?.value ?? ""),
  );
  const current = isControlled ? String(value) : internal;
  const selected = options.find((o) => o.value === current);
  // The widest label sets the trigger width, so it doesn't jump on change.
  const widest = options.reduce(
    (a, o) => (o.label.length > a.length ? o.label : a),
    placeholder,
  );

  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [pos, setPos] = React.useState<Position | null>(null);

  const setRefs = (node: HTMLSelectElement | null) => {
    nativeRef.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };

  function openList() {
    if (disabled || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const flip = below < 200 && above > below;
    setPos({
      left: rect.left,
      width: Math.max(rect.width, 160),
      maxHeight: Math.min(288, flip ? above : below),
      ...(flip
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
    setActive(Math.max(0, options.findIndex((o) => o.value === current)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
  }

  function pick(option: Option) {
    if (option.disabled) return;
    const el = nativeRef.current;
    if (el && option.value !== current) {
      // Drive the hidden native select so onChange gets a genuine event.
      Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value",
      )?.set?.call(el, option.value);
      el.dispatchEvent(new Event("change", { bubbles: true }));
      if (!isControlled) setInternal(option.value);
    }
    close();
    triggerRef.current?.focus();
  }

  // Close on outside press, resize, or scrolling anything but the list itself.
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        close();
      }
    };
    const onScroll = (e: Event) => {
      if (!panelRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    panelRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function move(step: 1 | -1) {
    if (!options.length) return;
    let next = active;
    for (let n = 0; n < options.length; n++) {
      next = (next + step + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    setActive(next);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openList();
      else move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault(); // Enter must not submit the surrounding form
      if (!open) openList();
      else if (options[active]) pick(options[active]);
    } else if (e.key === "Escape" && open) {
      e.stopPropagation(); // keep an enclosing slide-over open
      close();
    } else if (e.key === "Tab") {
      close();
    }
  }

  return (
    <div className={cn("relative inline-block max-w-full", className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          "flex h-10 w-full items-center rounded-md border border-slate-200 bg-white py-2 pl-3 pr-9 text-left text-sm text-slate-900 shadow-sm transition-colors",
          "hover:border-slate-300 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30",
          "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
          open && "border-primary-500 ring-2 ring-primary-500/30",
          triggerClassName,
        )}
      >
        <span className="grid min-w-0 flex-1">
          <span
            className={cn(
              "col-start-1 row-start-1 truncate",
              !selected && "text-slate-400",
            )}
          >
            {selected ? selected.label : placeholder}
          </span>
          <span
            aria-hidden
            className="invisible col-start-1 row-start-1 h-0 overflow-hidden whitespace-nowrap"
          >
            {widest}
          </span>
        </span>
      </button>
      <ChevronDown
        aria-hidden
        className={cn(
          "pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-transform",
          open && "rotate-180",
        )}
      />

      <select
        {...rest}
        ref={setRefs}
        name={name}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        value={isControlled ? current : undefined}
        defaultValue={isControlled ? undefined : internal}
        onChange={onChange ?? noop}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      >
        {children}
      </select>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={panelRef}
            id={listId}
            role="listbox"
            style={{
              position: "fixed",
              left: pos.left,
              top: pos.top,
              bottom: pos.bottom,
              minWidth: pos.width,
              maxHeight: pos.maxHeight,
            }}
            // Keep focus on the trigger, and keep clicks from reaching a
            // backdrop that sits above this in the React tree.
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
            className="z-[70] w-max max-w-[min(24rem,calc(100vw-1rem))] overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
          >
            {options.map((option, i) => {
              const isSelected = option.value === current;
              return (
                <li
                  key={option.value || `__empty-${i}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  data-index={i}
                  onClick={() => pick(option)}
                  onMouseMove={() => !option.disabled && setActive(i)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm text-slate-700",
                    i === active && "bg-slate-100",
                    isSelected && "font-medium text-primary-700",
                    option.disabled && "cursor-not-allowed text-slate-300",
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-primary-600"
                      aria-hidden
                    />
                  )}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
});
