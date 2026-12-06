import { useEffect, useRef, useState } from "react";

import type { Asset } from "../core/chain.ts";
import { formatBaseUnits } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { IconCheck, IconChevronDown } from "./icons.tsx";
import { TokenMark } from "./TokenMark.tsx";

export function AssetSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Asset[];
  onChange(denom: string): void;
}) {
  const { lang } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const selected = options.find((option) => option.denom === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    const frame = window.requestAnimationFrame(() => {
      const current = menuRef.current?.querySelector<HTMLElement>(
        '[aria-selected="true"]',
      );
      (current ?? menuRef.current?.querySelector<HTMLElement>("[role=option]"))?.focus();
    });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.cancelAnimationFrame(frame);
    };
  }, [open]);

  if (!selected) return null;

  const select = (denom: string) => {
    onChange(denom);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={rootRef} className={`send-island asset-select ${open ? "is-open" : ""}`}>
      <span className="send-island__label">{label}</span>

      <button
        ref={triggerRef}
        type="button"
        className="asset-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected.symbol}`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <TokenMark symbol={selected.symbol} size={30} />
        <span className="asset-select__body">
          <span className="asset-select__symbol">{selected.symbol}</span>
          <span className="asset-select__name">{selected.name}</span>
        </span>
        <span className="asset-select__balance">
          {formatBaseUnits(selected.amount, selected.decimals, lang)}
        </span>
        <IconChevronDown size={16} />
      </button>

      {open ? (
        <div
          ref={menuRef}
          className="asset-select__menu"
          role="listbox"
          aria-label={label}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            const items = Array.from(
              menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? [],
            );
            const index = items.indexOf(document.activeElement as HTMLButtonElement);
            const next =
              event.key === "ArrowDown"
                ? (index + 1) % items.length
                : (index - 1 + items.length) % items.length;
            items[next]?.focus();
          }}
        >
          {options.map((option) => {
            const active = option.denom === selected.denom;
            return (
              <button
                key={option.denom}
                type="button"
                role="option"
                aria-selected={active}
                className={`asset-select__option ${active ? "is-active" : ""}`}
                onClick={() => select(option.denom)}
              >
                <TokenMark symbol={option.symbol} size={30} />
                <span className="asset-select__option-body">
                  <strong>{option.symbol}</strong>
                  <small>{option.name}</small>
                </span>
                <span className="asset-select__option-balance">
                  {formatBaseUnits(option.amount, option.decimals, lang)}
                </span>
                {active ? <IconCheck size={16} /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
