// 24px-grid stroke icons (from the design files) + the Google "G" mark.
const base = { 'aria-hidden': true, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

export const SlidersIcon = () => (
  <svg {...base} width="20" height="20" stroke-width="1.6"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
);
export const CloseIcon = () => (
  <svg {...base} width="18" height="18" stroke-width="1.6"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const CheckIcon = () => (
  <svg {...base} width="12" height="12" stroke-width="3"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const SparkleIcon = () => (
  <svg {...base} width="16" height="16" stroke-width="1.7"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" /><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>
);
export const PlusIcon = () => (
  <svg {...base} width="16" height="16" stroke-width="1.8"><path d="M12 5v14M5 12h14" /></svg>
);
export const TrashIcon = () => (
  <svg {...base} width="14" height="14" stroke-width="1.8"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" /></svg>
);
export const ExternalIcon = () => (
  <svg {...base} width="12" height="12" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" /></svg>
);
export const GoogleMark = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);
