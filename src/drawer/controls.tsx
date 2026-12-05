import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CheckIcon, SparkleIcon } from '../ui/icons';

export function Panel(p: { title: string; hint?: string; children: ComponentChildren }) {
  return (
    <section class="panel">
      <header class="panel-head">
        <h2>{p.title}</h2>
        {p.hint && <p>{p.hint}</p>}
      </header>
      {p.children}
    </section>
  );
}

export function Field(p: { label: string; value?: string; htmlFor?: string; children: ComponentChildren }) {
  return (
    <div class="field">
      <div class="field-head">
        {p.htmlFor ? <label for={p.htmlFor}>{p.label}</label> : <span>{p.label}</span>}
        {p.value != null && <span class="field-value">{p.value}</span>}
      </div>
      {p.children}
    </div>
  );
}

export function Segmented<T extends string>(p: {
  label: string;
  options: readonly (readonly [T, string])[];
  current: T;
  onPick: (v: T) => void;
  cols?: number;
}) {
  return (
    <div class="segmented" role="radiogroup" aria-label={p.label} style={{ gridTemplateColumns: `repeat(${p.cols ?? p.options.length}, minmax(0, 1fr))` }}>
      {p.options.map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={p.current === id} onClick={() => p.onPick(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Slider(p: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  disabled?: boolean;
  onInput: (v: number) => void;
}) {
  const pct = ((p.value - p.min) / (p.max - p.min)) * 100;
  return (
    <Field label={p.label} htmlFor={p.id} value={p.format ? p.format(p.value) : String(p.value)}>
      <input
        id={p.id}
        class="slider"
        type="range"
        min={p.min}
        max={p.max}
        step={p.step ?? 1}
        value={p.value}
        disabled={p.disabled}
        style={{ '--pct': `${pct}%` }}
        onInput={(e) => p.onInput(Number((e.target as HTMLInputElement).value))}
      />
    </Field>
  );
}

export function Toggle(p: { label: string; meta?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" class="switch-row" role="switch" aria-checked={p.on} onClick={() => p.onChange(!p.on)}>
      <span class="switch-text">
        <span class="switch-label">{p.label}</span>
        {p.meta && <span class="switch-meta">{p.meta}</span>}
      </span>
      <span class="switch-track">
        <span />
      </span>
    </button>
  );
}

/**
 * Preset swatches + a native colour input. With `auto`, a first swatch
 * derives the colour from the current photo; picking anything else turns it off.
 */
export function ColorPicker(p: {
  label: string;
  presets: { hex: string; name: string }[];
  value: string;
  onPick: (hex: string) => void;
  auto?: { on: boolean; color: string | null; onPick: () => void };
}) {
  const autoOn = !!p.auto?.on;
  const isPreset = p.presets.some((c) => c.hex.toUpperCase() === p.value.toUpperCase());
  return (
    <>
      <div class="swatches" role="radiogroup" aria-label={p.label}>
        {p.auto && (
          <button
            type="button"
            role="radio"
            class="swatch swatch-auto"
            aria-checked={autoOn}
            aria-label="Auto, from the photo"
            title="Auto: matched to each photo"
            onClick={p.auto.onPick}
          >
            <span style={p.auto.color ? { '--auto': p.auto.color } : undefined}>{autoOn ? <CheckIcon /> : <SparkleIcon />}</span>
          </button>
        )}
        {p.presets.map((c) => {
          const on = !autoOn && c.hex.toUpperCase() === p.value.toUpperCase();
          return (
            <button key={c.hex} type="button" role="radio" class="swatch" aria-checked={on} aria-label={c.name} title={c.name} onClick={() => p.onPick(c.hex)}>
              <span style={{ background: c.hex }}>{on && <CheckIcon />}</span>
            </button>
          );
        })}
        <label class="swatch swatch-custom" aria-checked={!autoOn && !isPreset} title="Custom colour" data-custom={(!autoOn && !isPreset) || undefined}>
          <span style={!autoOn && !isPreset ? { background: p.value } : undefined}>{!autoOn && !isPreset && <CheckIcon />}</span>
          <input
            type="color"
            aria-label={`Custom ${p.label.toLowerCase()}`}
            value={p.value.toLowerCase()}
            onInput={(e) => p.onPick((e.target as HTMLInputElement).value.toUpperCase())}
          />
        </label>
      </div>
      {autoOn && <p class="swatch-note">Matched to each photo{p.auto?.color ? '' : ' once it loads'}.</p>}
    </>
  );
}

/** Element size via ResizeObserver. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e!.contentRect;
      setSize((s) => (s.w === r.width && s.h === r.height ? s : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}
