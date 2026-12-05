import type { PhotoSource, Topic } from '../lib/settings';

export interface Credit {
  name: string;
  profileUrl: string;
  photoUrl: string;
  site: 'Unsplash' | 'Pexels';
  siteUrl: string;
}

export interface Photo {
  id: string;
  source: PhotoSource;
  /** Display URL. Uploads use `idb:<id>`, resolved to an object URL at display time. */
  url: string;
  width?: number;
  height?: number;
  /** Average colour, painted while the image loads. */
  color?: string;
  credit?: Credit;
  /** Unsplash: endpoint to ping when the photo is used (API guideline). */
  downloadLocation?: string;
}

export class PhotoError extends Error {
  constructor(
    public kind: 'missing-key' | 'bad-key' | 'rate-limited' | 'network' | 'empty',
    message: string,
  ) {
    super(message);
  }
}

/** A remote photo API. Returns a batch so one request feeds several new tabs. */
export interface PhotoProvider {
  readonly id: 'unsplash' | 'pexels';
  readonly label: string;
  readonly keyUrl: string;
  readonly origins: string[];
  batch(opts: { key: string; topics: Topic[]; width: number }): Promise<Photo[]>;
  /** Called once when a photo becomes the visible background. */
  onShown?(photo: Photo, key: string): void;
}
