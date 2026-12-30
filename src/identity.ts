import type { Work } from './types.ts'

// Titles found by live search carry their provider's ID:
// tm- TMDB film, ts- TMDB series, ax- MusicBrainz release group.
const forms = {
  tm: /^tm-\d{1,10}$/, ts: /^ts-\d{1,10}$/,
  ax: /^ax-[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/,
}
const kind = (id: string) => (Object.keys(forms) as (keyof typeof forms)[]).find(key => forms[key].test(id))
export const isLive = (id: string) => !!kind(id)

export const posterUrl = (path: string) => 'https://image.tmdb.org/t/p/w342' + path
export const coverUrl = (id: string) => 'https://coverartarchive.org/release-group/' + id.slice(3) + '/front-250'

export function sourceOf(id: string) {
  const found = kind(id)
  if (found === 'tm') return 'https://www.themoviedb.org/movie/' + id.slice(3)
  if (found === 'ts') return 'https://www.themoviedb.org/tv/' + id.slice(3)
  return found ? 'https://musicbrainz.org/release-group/' + id.slice(3) : ''
}

// Saved lists travel through files and accounts. Only addresses this app could
// have made itself are kept.
export function trustedImage(id: string, image: unknown) {
  const found = kind(id)
  if (found === 'ax') return coverUrl(id)
  return found && typeof image === 'string' &&
    /^https:\/\/image\.tmdb\.org\/t\/p\/w342\/[\w-]+\.(jpg|png|webp)$/.test(image) ? image : ''
}

export const plainTitle = (title: string) => {
  const plain = title.normalize('NFKC').toLowerCase()
  // Ignore case, spacing and punctuation, but keep accents and every word.
  return plain.replace(/[\p{P}\s]/gu, '') || plain.trim()
}

// Built-in titles have their own IDs. `ref` ties them to the same work online.
export function indexWorks(works: Work[]) {
  const index = new Map<string, Work>()
  for (const work of works) if (work.ref) index.set(work.ref, work)
  for (const work of works) index.set(work.id, work)
  return index
}
