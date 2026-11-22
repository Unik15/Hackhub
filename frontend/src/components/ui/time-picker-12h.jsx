import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Clock } from "lucide-react";
import { cn } from "@/utils/cn";
import {
  formatTime12h,
  parseTime24,
  to24HourTime,
} from "@/utils/hackathonDateTime";

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
const PERIODS = ["AM", "PM"];

function resolveParts(value, fallbackValue) {
  return (
    parseTime24(value) ??
    parseTime24(fallbackValue) ?? { hour12: 12, minute: "00", period: "AM" }
  );
}

/**
 * Reusable 12-hour time picker.
 *
 * The form value stays in the existing 24-hour "HH:mm" format, so no backend,
 * database, timezone, or duration code needs to change. Only the way the user
 * chooses the time is different.
 */
export default function TimePicker12h({
  id,
  value,
  onChange,
  onBlur,
  error = false,
  disabled = false,
  defaultValue = "09:00",
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => resolveParts(value, defaultValue));
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const panelId = useId();
  const label = formatTime12h(value);

  // Load an existing value correctly (important for reset/edit flows).
  useEffect(() => {
    if (!open) setDraft(resolveParts(value, defaultValue));
  }, [value, defaultValue, open]);

  // Close when the user interacts outside this picker.
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!wrapperRef.current?.contains(event.target)) {
        setOpen(false);
        onBlur?.(event);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, onBlur]);

  const closePicker = () => {
    setOpen(false);
    onBlur?.();
  };

  const togglePicker = () => {
    if (disabled) return;
    if (open) {
      closePicker();
      return;
    }
    setDraft(resolveParts(value, defaultValue));
    setOpen(true);
  };

  const commit = (next) => {
    setDraft(next);
    const nextValue = to24HourTime(next.hour12, next.minute, next.period);
    if (nextValue !== null) onChange?.(nextValue);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      closePicker();
      triggerRef.current?.focus();
    }
  };

  return (
    <div ref={wrapperRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        type="button"
        id={id}
        ref={triggerRef}
        disabled={disabled}
        onClick={togglePicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-invalid={error || undefined}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border bg-background px-3.5 py-2.5 text-left text-sm font-body text-foreground outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          error ? "border-destructive" : "border-border focus:border-primary"
        )}
      >
        <span className={cn("flex items-center gap-2", !label && "text-muted-foreground/60")}>
          <Clock size={14} className="shrink-0 text-muted-foreground" />
          {label ? <span className="font-stub">{label}</span> : "Select time"}
        </span>
        <ChevronDown
          size={15}
          className={cn("shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Choose a time"
          className="mt-2 rounded-lg border border-border bg-popover p-3 shadow-lg"
        >
          <div className="grid grid-cols-3 gap-2 text-center font-ui text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Hour</span>
            <span>Minute</span>
            <span>Period</span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2">
            <TimeColumn
              label="Hour"
              values={HOURS}
              selected={String(draft.hour12)}
              onSelect={(hour) => commit({ ...draft, hour12: Number(hour) })}
            />
            <TimeColumn
              label="Minute"
              values={MINUTES}
              selected={draft.minute}
              onSelect={(minute) => commit({ ...draft, minute })}
            />
            <TimeColumn
              label="Period"
              values={PERIODS}
              selected={draft.period}
              onSelect={(period) => commit({ ...draft, period })}
            />
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="font-body text-[11px] text-muted-foreground">
              {formatTime12h(to24HourTime(draft.hour12, draft.minute, draft.period) || "") || "Select a time"}
            </p>
            <button
              type="button"
              onClick={closePicker}
              className="rounded border border-border px-3 py-1.5 text-xs font-ui font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TimeColumn({ label, values, selected, onSelect }) {
  const listRef = useRef(null);
  const columnId = useId();

  // Keep the active row visible without scrolling the whole modal/page.
  useEffect(() => {
    const list = listRef.current;
    const option = list?.querySelector(`[data-value="${selected}"]`);
    if (!list || !option) return;

    list.scrollTop = option.offsetTop - list.clientHeight / 2 + option.offsetHeight / 2;
  }, [selected, values]);

  const moveSelection = (event) => {
    const currentIndex = values.indexOf(selected);
    let nextIndex = currentIndex;

    switch (event.key) {
      case "ArrowDown":
        nextIndex = Math.min(values.length - 1, currentIndex + 1);
        break;
      case "ArrowUp":
        nextIndex = Math.max(0, currentIndex - 1);
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = values.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    onSelect(values[nextIndex]);
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      aria-activedescendant={`${columnId}-${selected}`}
      onKeyDown={moveSelection}
      className="relative h-40 overflow-y-auto overscroll-contain rounded-md border border-border bg-background p-1 outline-none focus:border-primary"
    >
      {values.map((value) => {
        const isSelected = value === selected;

        return (
          <div
            key={value}
            id={`${columnId}-${value}`}
            role="option"
            aria-selected={isSelected}
            data-value={value}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(value)}
            className={cn(
              "flex h-8 cursor-pointer items-center justify-center rounded font-stub text-sm transition-colors",
              isSelected
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {value}
          </div>
        );
      })}
    </div>
  );
}
