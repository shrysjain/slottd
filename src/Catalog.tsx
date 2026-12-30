import { useEffect, useRef } from 'react'
import { ArrowUp, Bookmark, BookmarkCheck, Check, ChevronDown, Plus, Upload } from 'lucide-react'
import { Art } from './Art'
import { filterCatalog, type BrowseState, type Scope } from './browse'
import type { Live } from './live'
import type { Work } from './types'

interface CatalogProps {
  all: Work[]
  name: string
  live: Live
  filters: BrowseState
  update: (next: Partial<BrowseState>) => void
  saved: Set<string>
  imported: Set<string>
  ranks: Map<string,number>
  picks: string[]
  toggle: (id: string) => void
  bookmark: (id: string) => void
  details: (work: Work) => void
  openImport?: () => void
  manual: () => void
  paused: boolean
}

export function Catalog({ all, name, live, filters, update, saved, imported, ranks, picks, toggle,
  bookmark, details, openImport, manual, paused }: CatalogProps) {
  const { scope, genre, decade, limit } = filters
  const local = filterCatalog(all, filters, saved, imported, ranks)
  // Built-in matches show at once. Online ones join after them, so nothing
  // already on screen moves.
  const shown = new Set(local.map(w => w.id))
  const matches = [...local, ...filterCatalog(live.works, { ...filters, query: '', shuffle: 0, scope: 'popular' }, saved, imported, new Map())
    .filter(w => !shown.has(w.id))]
  const genres = [...new Set(all.flatMap(w => w.genres ?? []))].sort()
  const decades = [...new Set(all.filter(w => w.year).map(w => Math.floor(w.year / 10) * 10))].sort((a,b) => b-a)
  const more = useRef<HTMLButtonElement>(null)
  const canLoad = limit < matches.length || live.more
  const nextPage = () => {
    if (limit + 24 > matches.length) live.next()
    if (limit < matches.length) update({limit: limit + 24})
  }
  useEffect(() => {
    if (!more.current || !canLoad || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) nextPage()
    }, {rootMargin: '300px'})
    observer.observe(more.current)
    return () => observer.disconnect()
  }, [filters, canLoad, matches.length, live.status])

  return <>
    <div className="filters">
      <label className="filter source">
        <select aria-label="Collection" value={scope} onChange={e => update({scope:e.target.value as Scope, genre:'', decade:'', query:'', shuffle:0})}>
          <option value="popular">Popular</option>
          <option value="saved">Saved ({saved.size})</option>
          {imported.size > 0 && <option value="imported">Letterboxd</option>}
        </select><ChevronDown size={15}/>
      </label>
      {!!genres.length && <label className="filter">
        <select aria-label="Genre" value={genre} onChange={e => update({genre:e.target.value})}>
          <option value="">Genre</option>
          {genres.map(g => <option key={g}>{g}</option>)}
        </select><ChevronDown size={15}/>
      </label>}
      <label className="filter">
        <select aria-label="Decade" value={decade} onChange={e => update({decade:e.target.value})}>
          <option value="">Decade</option>
          {decades.map(d => <option value={d} key={d}>{d}s</option>)}
        </select><ChevronDown size={15}/>
      </label>
      <span className="total" role="status">{matches.length.toLocaleString()}{live.more && '+'} {name}{(matches.length !== 1 || live.more) && 's'}</span>
      <div className="extras">
        {openImport && <button className="text" onClick={openImport}><Upload size={16}/>Import Letterboxd</button>}
        <button className="text" onClick={manual}><Plus size={17}/>Add manually</button>
      </div>
    </div>
    <section className="grid" aria-label={name + ' suggestions'}>
      {matches.slice(0, limit).map(work => {
        const selected = picks.includes(work.id)
        const rank = ranks.get(work.id)
        const stored = saved.has(work.id)
        return <div className="tile-wrap" key={work.id}>
          <button className="tile" aria-pressed={rank ? undefined : selected}
            onClick={() => rank ? details(work) : toggle(work.id)}>
            <span className="cover">
              <Art work={work}/>
              <span className={'badge' + (rank ? ' ranked' : '')}>
                {rank ? '#' + rank : selected ? <Check size={17} strokeWidth={3}/> : <Plus size={17}/>}
              </span>
            </span>
            <span className="title" title={work.title}>{work.title}</span>
            <span className="meta">{name === 'album' ? work.creator : work.year || work.creator || 'Year unknown'}</span>
          </button>
          {!rank && !paused && <button className={'mark' + (stored ? ' stored' : '')}
            title={stored ? 'Remove from saved' : 'Save for later'} aria-pressed={stored}
            aria-label={(stored ? 'Unsave ' : 'Save ') + work.title} onClick={() => bookmark(work.id)}>
            {stored ? <BookmarkCheck size={17}/> : <Bookmark size={17}/>}
          </button>}
        </div>
      })}
    </section>
    {live.status === 'loading' && <p className="online" role="status">Searching {name === 'album' ? 'MusicBrainz' : 'TMDB'}…</p>}
    {live.status === 'failed' && <p className="online" role="status">Online search didn’t respond.
      <button className="text" onClick={live.retry}>Try again</button></p>}
    {canLoad ? <button className="outline more" ref={more} onClick={nextPage}>Show more {name}s <ChevronDown size={16}/></button> :
      live.status !== 'loading' && <div className="manual">
        {!matches.length && live.status !== 'failed' && <p>{scope === 'saved' && !saved.size ? 'Bookmark titles to save them here.' : 'No matches with these filters.'}</p>}
        <button onClick={() => {
          update({scope:'popular', genre:'', decade:'', query:'', shuffle:0})
          window.scrollTo(0,0)
        }}>{matches.length ? 'Back to top' : 'Browse popular ' + name + 's'} <ArrowUp size={16}/></button>
      </div>}
  </>
}
