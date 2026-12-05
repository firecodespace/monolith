import { topicQuery, type Topic } from '../lib/settings';
import { PhotoError, type Photo, type PhotoProvider } from './types';

const APP = 'monolith_new_tab';
const utm = (url: string) => `${url}${url.includes('?') ? '&' : '?'}utm_source=${APP}&utm_medium=referral`;
/** One topic per batch, at random, so a mix of topics alternates batch by batch. */
const pickTopic = (topics: Topic[]) => (topics.length ? topicQuery(topics[Math.floor(Math.random() * topics.length)]!) : 'nature landscape');

async function call(url: string, headers: Record<string, string>): Promise<any> {
  let res: Response;
  try {
    res = await fetch(url, { headers, cache: 'no-store' });
  } catch (err) {
    throw new PhotoError('network', `Network error: ${(err as Error).message}`);
  }
  if (res.status === 401) throw new PhotoError('bad-key', 'The API key was rejected.');
  if (res.status === 429 || (res.status === 403 && /rate limit/i.test(await res.clone().text()))) {
    throw new PhotoError('rate-limited', 'Hourly API limit reached; trying again later.');
  }
  if (res.status === 403) throw new PhotoError('bad-key', 'The API key is not allowed to do this.');
  if (!res.ok) throw new PhotoError('network', `HTTP ${res.status}`);
  return res.json();
}

/**
 * Unsplash. Guidelines followed:
 *  - hotlink `photo.urls` (we resize the `raw` URL with imgix params, as documented)
 *  - ping `links.download_location` when a photo is used
 *  - credit the photographer and Unsplash, with UTM referral params
 * Batches of 10 keep the demo-tier limit (50 req/h) comfortable even on "every tab".
 */
export const unsplash: PhotoProvider = {
  id: 'unsplash',
  label: 'Unsplash',
  keyUrl: 'https://unsplash.com/oauth/applications',
  origins: ['https://api.unsplash.com/*'],
  async batch({ key, topics, width }) {
    const q = new URLSearchParams({ count: '10', orientation: 'landscape', content_filter: 'high', query: pickTopic(topics) });
    const data = await call(`https://api.unsplash.com/photos/random?${q}`, { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' });
    if (!Array.isArray(data) || !data.length) throw new PhotoError('empty', 'No photos for these topics.');
    return data.map(
      (p: any): Photo => ({
        id: `unsplash:${p.id}`,
        source: 'unsplash',
        url: `${p.urls.raw}&w=${width}&q=82&fm=jpg&fit=max`,
        width: p.width,
        height: p.height,
        color: p.color,
        downloadLocation: p.links?.download_location,
        credit: {
          name: p.user?.name ?? 'Unknown',
          profileUrl: utm(p.user?.links?.html ?? 'https://unsplash.com'),
          photoUrl: utm(p.links?.html ?? 'https://unsplash.com'),
          site: 'Unsplash',
          siteUrl: utm('https://unsplash.com'),
        },
      }),
    );
  },
  onShown(photo, key) {
    if (!photo.downloadLocation) return;
    fetch(photo.downloadLocation, { headers: { Authorization: `Client-ID ${key}` } }).catch(() => {});
  },
};

/**
 * Pexels. 200 req/h; a 40-photo search page from a random offset feeds
 * dozens of tabs per request. Pexels asks for a visible link back to Pexels
 * and credit to the photographer where possible.
 */
export const pexels: PhotoProvider = {
  id: 'pexels',
  label: 'Pexels',
  keyUrl: 'https://www.pexels.com/api/new/',
  origins: ['https://api.pexels.com/*'],
  async batch({ key, topics, width }) {
    const q = new URLSearchParams({
      query: pickTopic(topics),
      orientation: 'landscape',
      size: 'large',
      per_page: '40',
      page: String(1 + Math.floor(Math.random() * 5)),
    });
    const data = await call(`https://api.pexels.com/v1/search?${q}`, { Authorization: key });
    const photos = Array.isArray(data?.photos) ? data.photos : [];
    if (!photos.length) throw new PhotoError('empty', 'No photos for these topics.');
    const shuffled = photos.sort(() => Math.random() - 0.5);
    return shuffled.map(
      (p: any): Photo => ({
        id: `pexels:${p.id}`,
        source: 'pexels',
        url: `${p.src.original}?auto=compress&cs=tinysrgb&w=${width}`,
        width: p.width,
        height: p.height,
        color: p.avg_color,
        credit: {
          name: p.photographer ?? 'Unknown',
          profileUrl: p.photographer_url ?? 'https://www.pexels.com',
          photoUrl: p.url ?? 'https://www.pexels.com',
          site: 'Pexels',
          siteUrl: 'https://www.pexels.com',
        },
      }),
    );
  },
};

export const PROVIDERS = { unsplash, pexels } as const;
