import snapshot from './screenSnapshot.json' with { type: 'json' }
import { posterUrl, sourceOf } from './identity.ts'
import type { Work } from './types.ts'

// Films and shows from TMDB, best known first. Rebuild the snapshot with
// scripts/screen_catalog.py at least every six months, as TMDB's terms require.
// Hand-picked titles come first so a first visit starts with a varied row.
const firstMovies = [
  'mtt0816692', // Interstellar
  'mtt6751668', // Parasite
  'mtt3783958', // La La Land
  'mtt15239678', // Dune: Part Two
  'mtt0245429', // Spirited Away
  'mtt0468569', // The Dark Knight
  'mtt2278388', // The Grand Budapest Hotel
  'mtt1375666', // Inception
  'mtt2582802', // Whiplash
  'mtt6710474', // Everything Everywhere All at Once
  'mtt0133093', // The Matrix
  'mtt5052448', // Get Out
  'mtt1517268', // Barbie
  'mtt15398776', // Oppenheimer
  'mtt0120338', // Titanic
  'mtt2543164', // Arrival
  'mtt4975722', // Moonlight
  'mtt9362722', // Spider-Man: Across the Spider-Verse
  'mtt0110912', // Pulp Fiction
  'mtt0109830', // Forrest Gump
  'mtt0111161', // The Shawshank Redemption
  'mtt1187043', // 3 Idiots
  'mtt0114709', // Toy Story
  'mtt1392190', // Mad Max: Fury Road
]
const firstShows = [
  'stt0903747', // Breaking Bad
  'stt4574334', // Stranger Things
  'stt0944947', // Game of Thrones
  'stt0386676', // The Office
  'stt11280740', // Severance
  'stt7660850', // Succession
  'stt14452776', // The Bear
  'stt0108778', // Friends
  'stt1190634', // The Boys
  'stt1632701', // Suits
  'stt10919420', // Squid Game
  'stt3581920', // The Last of Us
  'stt2442560', // Peaky Blinders
  'stt3032476', // Better Call Saul
  'stt0141842', // The Sopranos
  'stt2085059', // Black Mirror
  'stt5687612', // Fleabag
  'stt0417299', // Avatar: The Last Airbender
  'stt2861424', // Rick and Morty
  'stt11691774', // Only Murders in the Building
  'stt13406094', // The White Lotus
  'stt13443470', // Wednesday
  'stt2356777', // True Detective
  'stt10986410', // Ted Lasso
]

interface Row { id: string; tmdb?: number; title: string; year: number; creator: string; genres: string[]; poster?: string }

function build(rows: Row[], first: string[], prefix: 'tm-' | 'ts-'): Work[] {
  const works = rows.map(({ id, tmdb, poster, ...row }): Work => {
    const ref = tmdb ? prefix + tmdb : ''
    return { ...row, id, ...(ref && ref !== id && { ref }), image: poster ? posterUrl(poster) : '', source: sourceOf(ref) }
  })
  const byId = new Map(works.map(w => [w.id, w]))
  const lead = first.map(id => byId.get(id)!)
  return [...lead, ...works.filter(w => !first.includes(w.id))]
}

export const movies = build(snapshot.movie, firstMovies, 'tm-')
export const shows = build(snapshot.series, firstShows, 'ts-')
