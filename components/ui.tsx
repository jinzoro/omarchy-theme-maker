"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import {
  contrastRatio,
  ensureContrast,
  hslToHex,
  normalizeHex,
  parseHex,
  rgbToHsl,
} from "@/lib/color";
import type { PaletteField } from "@/lib/palette";
import type { Issue } from "@/lib/types";

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" style={wide ? { width: "min(860px, 100%)" } : undefined} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
        {children}
        {footer ? <div className="modal-actions">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  const percent = Math.round(((value - min) / (max - min)) * 100);
  return (
    <div className="field">
      <div className="slider-row">
        <span className="field-label">{label}</span>
        <span className="value">{format ? format(value) : value}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          style={{ "--fill": `${percent}%` } as CSSProperties}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </div>
      {hint ? <span className="tiny">{hint}</span> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className={option.value === value ? "active" : ""}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Textarea({
  value,
  onChange,
  placeholder,
  rows = 4,
  className = "",
}: {
  value: string;
  onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
}) {
  return (
    <textarea
      className={`textarea ${className}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      spellCheck={false}
    />
  );
}

export function Toggle({
  checked,
  onChange,
  title,
  description,
  meta,
  badge,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  description?: string;
  meta?: string;
  badge?: ReactNode;
}) {
  return (
    <label className={`toggle${checked ? " on" : ""}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="toggle-body">
        <span className="toggle-name">
          {title}
          {badge}
        </span>
        {description ? <span className="toggle-desc">{description}</span> : null}
        {meta ? <span className="toggle-path">{meta}</span> : null}
      </span>
    </label>
  );
}

export function ContrastPill({ ratio, threshold }: { ratio: number; threshold: number }) {
  const passes = ratio >= threshold;
  return (
    <span className={`ratio ${passes ? "pass" : "fail"}`} title={`${ratio.toFixed(2)}:1, needs ${threshold}:1`}>
      {ratio.toFixed(1)}:1
    </span>
  );
}

export function ColorField({
  field,
  value,
  background,
  onChange,
  onAuto,
}: {
  field: PaletteField;
  value: string;
  background: string;
  onChange: (value: string, coalesce?: string) => void;
  onAuto: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [open, setOpen] = useState(false);
  useEffect(() => setDraft(value), [value]);

  const ratio = useMemo(
    () => (field.contrast ? contrastRatio(value, background) : null),
    [value, background, field.contrast],
  );
  const hsl = useMemo(() => {
    const rgb = parseHex(value);
    return rgb ? rgbToHsl(rgb) : { h: 0, s: 0, l: 50 };
  }, [value]);
  const fixed = field.contrast ? ensureContrast(value, background, field.contrast) : value;

  return (
    <div className={`color-field${open ? " focus" : ""}`}>
      <div className="color-top">
        <span className="swatch" style={{ background: value }} title={value}>
          <input
            type="color"
            value={value}
            aria-label={`${field.label} color`}
            onChange={(event) => onChange(event.target.value, `color-${field.key}`)}
          />
        </span>
        <span className="color-meta">
          <span className="color-name">
            <label htmlFor={id} style={{ cursor: "pointer" }}>
              {field.label}
            </label>
            <button
              type="button"
              className="btn small ghost"
              style={{ padding: "0 4px", border: "none", marginLeft: "auto" }}
              onClick={() => setOpen((current) => !current)}
              aria-expanded={open}
              aria-label={`${open ? "Hide" : "Show"} HSV controls for ${field.label}`}
            >
              {open ? "−" : "⋯"}
            </button>
          </span>
          <input
            id={id}
            className="hex-input"
            value={draft}
            spellCheck={false}
            onChange={(event) => {
              const next = event.target.value;
              setDraft(next);
              const normalized = normalizeHex(next);
              if (normalized) onChange(normalized);
            }}
            onBlur={() => setDraft(value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") (event.target as HTMLInputElement).blur();
            }}
          />
        </span>
        {ratio !== null && field.contrast ? <ContrastPill ratio={ratio} threshold={field.contrast} /> : null}
      </div>
      {open ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {(
            [
              { key: "h", label: "H", min: 0, max: 360, value: hsl.h, unit: "°" },
              { key: "s", label: "S", min: 0, max: 100, value: hsl.s, unit: "%" },
              { key: "l", label: "L", min: 0, max: 100, value: hsl.l, unit: "%" },
            ] as const
          ).map((part) => (
            <div key={part.key} className="slider-row" style={{ gridTemplateColumns: "14px 1fr auto" }}>
              <span className="tiny">{part.label}</span>
              <span className="tiny" style={{ textAlign: "right" }}>
                {part.value}
                {part.unit}
              </span>
              <input
                type="range"
                min={part.min}
                max={part.max}
                value={part.value}
                aria-label={`${field.label} ${part.label}`}
                style={{ "--fill": `${((part.value - part.min) / (part.max - part.min)) * 100}%` } as CSSProperties}
                onChange={(event) => {
                  const next = { ...hsl, [part.key]: Number(event.target.value) };
                  onChange(hslToHex(next), `hsl-${field.key}`);
                }}
              />
            </div>
          ))}
          <div className="row" style={{ marginTop: 2 }}>
            <span className="tiny" style={{ flex: 1 }}>
              {field.hint}
            </span>
            {field.contrast && ratio !== null && ratio < field.contrast ? (
              <button
                type="button"
                className="btn small"
                onClick={() => onChange(fixed)}
                title={`Move lightness to reach ${field.contrast}:1`}
              >
                Fix contrast
              </button>
            ) : null}
            <button type="button" className="btn small ghost" onClick={onAuto} title="Re-derive from the seed colors">
              Auto
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function IssueList({
  issues,
  onSelect,
}: {
  issues: Issue[];
  onSelect?: (issue: Issue) => void;
}) {
  if (!issues.length) {
    return <div className="hint">No problems found. Every generated file parses, and the palette clears Omarchy&apos;s contrast checks.</div>;
  }
  return (
    <div className="health-list">
      {issues.map((issue, index) => (
        <button
          type="button"
          key={`${issue.code ?? issue.message}-${index}`}
          className={`health-item ${issue.severity}`}
          onClick={() => onSelect?.(issue)}
          title={issue.file ? `${issue.file}${issue.key ? ` · ${issue.key}` : ""}` : undefined}
        >
          <span className="mark">{issue.severity === "error" ? "✕" : "!"}</span>
          <span>
            {issue.message}
            {issue.file ? <span className="tiny" style={{ display: "block" }}>{issue.file}{issue.key ? ` · ${issue.key}` : ""}</span> : null}
          </span>
        </button>
      ))}
    </div>
  );
}
