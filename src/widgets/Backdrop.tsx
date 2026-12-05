import { useState } from 'preact/hooks';
import { BUNDLED, currentPhoto, photoNatural, reportBrokenPhoto } from '../photos/engine';

/** Full-bleed photo + legibility scrim + dim layer. Paints the photo's average colour while loading. */
export function Backdrop() {
  const { photo, src } = currentPhoto.value;
  const [loaded, setLoaded] = useState<string | null>(null);

  return (
    <div class="backdrop" aria-hidden="true" style={{ backgroundColor: photo.color ?? '#202124' }}>
      <img
        key={src}
        src={src}
        alt=""
        decoding="async"
        fetchpriority="high"
        data-loaded={loaded === src || undefined}
        onLoad={(e) => {
          const img = e.currentTarget;
          setLoaded(src);
          photoNatural.value = { src, w: img.naturalWidth, h: img.naturalHeight };
        }}
        onError={() => reportBrokenPhoto(src)}
      />
      <div class="scrim" />
      <div class="dim" />
    </div>
  );
}

/** Photographer credit, as Unsplash/Pexels guidelines ask. Quiet until hovered. */
export function Credit() {
  const { photo } = currentPhoto.value;
  const c = photo.credit;
  if (!c || photo.id === BUNDLED.id) return null;
  return (
    <p class="credit">
      Photo by{' '}
      <a href={c.profileUrl} target="_blank" rel="noopener noreferrer">
        {c.name}
      </a>{' '}
      on{' '}
      <a href={c.siteUrl} target="_blank" rel="noopener noreferrer">
        {c.site}
      </a>
    </p>
  );
}
