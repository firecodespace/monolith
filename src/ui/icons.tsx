// Icons lifted from the design files (24px grid, stroke-based).
const base = { 'aria-hidden': true, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round' } as const;

export const PlayIcon = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10-6.5z" /></svg>
);
export const PauseIcon = () => (
  <svg {...base} width="14" height="14" stroke-width="2.4"><path d="M9 5v14M15 5v14" /></svg>
);
export const ResetIcon = () => (
  <svg {...base} width="15" height="15" stroke-width="1.8" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.7" /><path d="M4 4v5h5" /></svg>
);
export const RefreshIcon = () => (
  <svg {...base} width="18" height="18" stroke-width="1.6" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>
);
export const SlidersIcon = () => (
  <svg {...base} width="18" height="18" stroke-width="1.6"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
);
export const CloseIcon = () => (
  <svg {...base} width="18" height="18" stroke-width="1.6"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const CheckIcon = () => (
  <svg {...base} width="12" height="12" stroke-width="3" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
