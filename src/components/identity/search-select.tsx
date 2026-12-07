"use client";
import { useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchOption {
  id: string;
  label: string;
  hint?: string;
  prefix?: string;
}

/**
 * An accessible combobox (ARIA 1.2 pattern): type to filter, arrow keys to move, Enter to
 * choose, Escape to close. `extra` renders below the results, e.g. a "use my own" action.
 */
export function SearchSelect({
  label,
  placeholder,
  selected,
  search,
  onSelect,
  onClear,
  onFocus,
  extra,
  emptyText = "No matches",
  describedBy,
}: {
  label: string;
  placeholder: string;
  selected: SearchOption | null;
  search: (query: string) => SearchOption[];
  onSelect: (o: SearchOption) => void;
  onClear: () => void;
  onFocus?: () => void;
  extra?: (query: string, close: () => void) => React.ReactNode;
  emptyText?: string;
  describedBy?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const results = open ? search(query) : [];
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const choose = (o: SearchOption) => {
    onSelect(o);
    close();
  };

  if (selected && !open) {
    return (
      <div>
        <span className="text-[13px] text-ink-soft">{label}</span>
        <div className="mt-1 flex items-center gap-2 rounded-md border border-accent/60 bg-accent-soft/40 px-3 py-2.5 text-[15px]">
          {selected.prefix && (
            <span aria-hidden className="text-[17px] leading-none">
              {selected.prefix}
            </span>
          )}
          <span className="flex-1">{selected.label}</span>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              requestAnimationFrame(() => input.current?.focus());
            }}
            className="text-[13px] text-accent hover:underline"
          >
            Change
          </button>
          <button type="button" onClick={onClear} aria-label={`Clear ${label.toLowerCase()}`} className="rounded p-0.5 text-faint hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="text-[13px] text-ink-soft">
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2 rounded-md border border-line-strong bg-surface px-3 focus-within:border-accent">
        <Search aria-hidden className="size-4 text-faint" />
        <input
          ref={input}
          id={`${id}-input`}
          role="combobox"
          aria-expanded={open && (results.length > 0 || !!extra)}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${id}-opt-${active}` : undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          value={query}
          placeholder={placeholder}
          onFocus={() => {
            onFocus?.();
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter") {
              if (results[active]) {
                e.preventDefault();
                choose(results[active]);
              }
            } else if (e.key === "Escape") {
              close();
            }
          }}
          className="w-full bg-transparent py-2.5 text-[15px] outline-none placeholder:text-faint"
        />
      </div>
      {open && (query || results.length > 0) && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-line bg-raised shadow-raised">
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto py-1">
            {results.map((o, i) => (
              <li
                key={o.id}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer items-center gap-2 px-3 py-2 text-[14.5px]", i === active && "bg-sunken")}
              >
                {o.prefix && (
                  <span aria-hidden className="w-6 text-[17px] leading-none">
                    {o.prefix}
                  </span>
                )}
                <span className="flex-1">{o.label}</span>
                {o.hint && <span className="text-[12px] text-faint">{o.hint}</span>}
              </li>
            ))}
            {results.length === 0 && query && <li className="px-3 py-2 text-[13.5px] text-muted">{emptyText}</li>}
          </ul>
          {extra && query && <div className="border-t border-line" onMouseDown={(e) => e.preventDefault()}>{extra(query, close)}</div>}
        </div>
      )}
    </div>
  );
}
