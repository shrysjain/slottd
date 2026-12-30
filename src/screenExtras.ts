import snapshot from './screenSnapshot.json' with { type: 'json' }
import type { Work } from './types'

// Private prototype only. Snapshot of Cinemeta's Popular catalogs in provider
// order, with the hand-picked starters excluded. Rebuild with scripts/screen_catalog.py.
// https://v3-cinemeta.strem.io/catalog/movie/top.json
// https://v3-cinemeta.strem.io/catalog/series/top.json
// Film credits are directors. Series use the feed's writers when available.
// Verify metadata and artwork rights before redistribution or commercial use.
function withPoster(work: Omit<Work, 'image' | 'source'>): Work {
  const image = `https://images.metahub.space/poster/medium/${work.id.slice(1)}/img`
  return { ...work, image, source: image }
}

export const movieExtras: Work[] = snapshot.movie.map(withPoster)
export const showExtras: Work[] = snapshot.series.map(withPoster)
export const starterGenres: Record<string, string[]> = snapshot.starterGenres
