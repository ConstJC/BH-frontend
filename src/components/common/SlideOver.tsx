"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

/**
 * The header's top-right slot. `undefined` means "not inside a SlideOver";
 * `null` is the first render, before the slot element has mounted.
 */
const ActionSlotContext = createContext<HTMLElement | null | undefined>(
  undefined,
);

/**
 * Renders its children in the enclosing SlideOver's top-right header, so a
 * panel can put its Edit button there without lifting its state. Outside a
 * SlideOver (the same panel on a full page) it renders `fallback` in place.
 */
export function SlideOverAction({
  children,
  fallback = null,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const slot = useContext(ActionSlotContext);
  if (slot === undefined) return <>{fallback}</>;
  return slot ? createPortal(children, slot) : null;
}

interface SlideOverProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}

export function SlideOver({
  open,
  onClose,
  title,
  children,
  className,
  action,
}: SlideOverProps) {
  const [isClosing, setIsClosing] = useState(false);
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 300);
  };

  if (!open && !isClosing) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className={cn(
          "fixed inset-0 bg-black/30 backdrop-blur-sm",
          isClosing
            ? "animate-out fade-out duration-300"
            : "animate-in fade-in duration-300",
        )}
        onClick={handleClose}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal
        aria-labelledby="slideover-title"
        className={cn(
          "fixed right-0 top-2 bottom-2 z-50 flex h-auto w-full max-w-2xl flex-col rounded-l-2xl bg-white shadow-2xl",
          isClosing
            ? "animate-out slide-out-to-right duration-300"
            : "animate-in slide-in-from-right duration-300",
          className,
        )}
      >
        {/* Close button - positioned near the left edge of the panel */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute -left-12 top-0 z-60 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-lg hover:bg-slate-50"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6">
          <h2
            id="slideover-title"
            className="text-xl font-semibold text-slate-900"
          >
            {title}
          </h2>
          <div ref={setActionSlot} className="flex items-center gap-2">
            {action}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 pb-8">
          <ActionSlotContext.Provider value={actionSlot}>
            {children}
          </ActionSlotContext.Provider>
        </div>
      </div>
    </div>
  );
}
