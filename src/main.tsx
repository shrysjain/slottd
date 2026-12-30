import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Compass, Upload, ChevronRight, CircleHelp, CircleUser, Clapperboard, Equal,
  ListOrdered, Music2, Plus, Search, Shuffle, SkipForward, Tv, Undo2, X,
  Trash2, RotateCcw, HardDrive, Bookmark, ExternalLink, ChevronDown, ListChecks, Share2 } from 'lucide-react'
import { createRoot } from 'react-dom/client'
import { movies, shows } from './screen'
import { Art } from './Art'
import { Catalog } from './Catalog'
import { ImportMovies } from './ImportMovies'
import { CheckView, ROUND, type Check } from './CheckView'
import { confirm, nextPair, repair, stands, unconfirm } from './check'
import { SharePanel } from './SharePanel'
import { numbered } from './share'
import { choices, defaultBrowse, fold, matcher, notes, type BrowseState } from './browse'
import { found, useLiveSearch } from './live'
import { indexWorks, isLive } from './identity'
import { albums } from './albums'
import { albumExtras } from './albumExtras'
import { Backup } from './BackupPanel'
import type { Shelves } from './backup'
import { accountsEnabled, useAccount } from './account'
import { AccountPanel, ConflictPanel, syncText } from './AccountPanel'
import { onShelfChange, readShelf, writeShelf } from './store'
import { begin, cancel, choose, empty, postpone, remove, resolved, undo, type Shelf } from './library'
import { pivot, remaining, type Vote } from './ranking'
import type { Work } from './types'
import './style.css'

const media = {
  movies: { label: 'Movies', name: 'movie', icon: Clapperboard, works: movies },
  shows: { label: 'Shows', name: 'show', icon: Tv, works: shows },
  music: { label: 'Music', name: 'album', icon: Music2, works: [...albums, ...albumExtras] },
}
type Medium = keyof typeof media
type Modal = 'share' | 'import' | 'backup' | 'account' | 'conflict' | 'help' | 'add' | 'reset' | Work
const keys = Object.keys(media) as Medium[]
function current(): Medium {
  return keys.find(key => location.hash === '#' + key) ?? 'movies'
}

function App() {
  const [tab, setTab] = useState(current)
  useEffect(() => {
    const update = () => setTab(current())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return <Library key={tab} tab={tab} />
}

const noFind = { query: '', genre: '', decade: '' }
const browseMemory = new Map<Medium, BrowseState>()
const scrollMemory = new Map<Medium, number>()

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    // Start at the title. Browsers otherwise highlight the close button.
    el.querySelector('h2')!.focus()
    return () => el.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={close} onClick={e => {
    if (e.target === e.currentTarget) close()
  }}>
    <div className="dialog-content">
      <div className="dialog-top"><h2 tabIndex={-1}>{title}</h2><button aria-label="Close" className="icon" onClick={close}><X /></button></div>
      {children}
    </div>
  </dialog>
}

function Library({ tab }: { tab: Medium }) {
  const { name, works } = media[tab]
  const [s, setShelf] = useState<Shelf>(() => readShelf(tab))
  const account = useAccount()
  const signedIn = account.status === 'in'
  useEffect(() => { if (account.link) setModal('account') }, [account.link])
  const conflict = account.conflicts[tab]
  const [error, setError] = useState(false)
  const [modal, setModal] = useState<Modal>()
  const [filters, setFilters] = useState<BrowseState>(browseMemory.get(tab) ?? defaultBrowse)
  const [lastImport, setLastImport] = useState<{before: Shelf, count: number}>()
  const [showSaved, setShowSaved] = useState(24)
  const [find, setFind] = useState(noFind)
  const [check, setCheck] = useState<Check>()
  const { query } = filters
  function update(next: Partial<BrowseState>) {
    const settings = { ...filters, limit:24, ...next }
    browseMemory.set(tab, settings)
    setFilters(settings)
  }
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [message, setMessage] = useState('')
  const [fresh, setFresh] = useState(false)
  // Titles someone typed in come first. Imported and searched ones go last.
  const added = (w: Work) => w.id.startsWith('lb-') || isLive(w.id)
  const builtIn = useMemo(() => indexWorks(works), [works])
  const own = s.custom.filter(w => !builtIn.has(w.id))
  const all = [...own.filter(w => !added(w)), ...works, ...own.filter(added)]
  const byId = indexWorks(all)
  // A saved title can outlive its catalog entry. Keep its place and stay usable.
  const get = (id: string): Work => byId.get(id) ??
    { id, title: 'Unavailable title', year: 0, creator: '', image: '', source: '' }
  const live = useLiveSearch(tab, s.mode === 'pick' && filters.scope === 'popular' ? query : '', byId)
  const { mode, session, picks } = s
  const list = resolved(s)
  const round = session?.steps.at(-1)
  const paused = !!round?.pending.length
  const ranked = list.groups.flat()
  const saved = [...ranked, ...list.unranked]
  const initial = !ranked.length
  const music = tab === 'music'
  const ranks = new Map<string,number>()
  for (const group of list.groups) {
    const position = ranks.size + 1
    for (const id of group) ranks.set(id, position)
  }
  const imported = new Set(list.imports?.map(item => item.id))
  const unranked = new Set(list.unranked)
  const close = () => setModal(undefined)

  // Save the details of searched titles this list uses, and drop unused ones.
  function withDetails(next: Shelf): Shelf {
    const used = new Set([...next.picks, ...next.unranked, ...next.groups.flat(), ...next.session?.ids ?? [],
      ...next.imports?.map(item => item.id) ?? []])
    const kept = next.custom.filter(w => !isLive(w.id) || used.has(w.id))
    const known = new Set(kept.map(w => w.id))
    const fresh = [...used].filter(id => isLive(id) && !known.has(id) && !builtIn.has(id) && found.has(id))
    return fresh.length || kept.length < next.custom.length ?
      { ...next, custom: [...kept, ...fresh.map(id => found.get(id)!)] } : next
  }

  function change(draft: Shelf, requireSave = false) {
    const next = withDetails(draft)
    try {
      writeShelf(tab, next)
      setError(false)
    } catch {
      if (requireSave) return false
      setError(true)
    }
    setLastImport(undefined)
    setMessage('')
    setFresh(next.mode === 'list' && s.mode === 'compare' && !next.session?.steps.at(-1)?.pending.length)
    setShelf(next)
    if (s.mode !== next.mode) close()
    return true
  }

  // Account sync or another window replaced this list.
  useEffect(() => onShelfChange((changed, origin) => {
    if (changed !== tab || origin === 'app') return
    setLastImport(undefined)
    setFresh(false)
    setShelf(readShelf(tab))
  }), [tab])

  function advance(from: Check, next: Partial<Check> = {}) {
    setCheck({ count: from.count, moved: from.moved, shown: from.shown, ...next })
  }
  function answerCheck(id: string) {
    if (!check?.pair) return
    if (id === check.pair.lower) setCheck({ ...check, conflict: true, note: undefined })
    else {
      change(confirm(list, check.pair))
      advance(check, { count: check.count + 1, back: check })
    }
  }
  function undoCheck() {
    if (!check) return
    if (check.conflict) return setCheck({ ...check, conflict: false })
    const { back } = check
    if (!back) return
    change(back.repairing ? undo(s) : unconfirm(list, back.pair!))
    setCheck(back)
  }
  // Runs before the screen is drawn, so there is no blank frame between pairs.
  useLayoutEffect(() => {
    if (!check || check.over || mode === 'compare') return
    if (mode !== 'list' || paused) return setCheck(undefined)
    if (check.repairing) {
      const placed = round?.placed
      if (!placed) return setCheck({ ...check, repairing: false })
      return advance(check, { count: check.count + 1, moved: check.moved + 1, back: check,
        note: get(placed).title + ' is now #' + ranks.get(placed) + '.' })
    }
    if (stands(list.groups, check.pair)) return
    const pair = check.count < ROUND ? nextPair(list.groups, list.decisions, check.shown) : undefined
    setCheck({ ...check, conflict: false, pair, over: !pair, shown: pair ? [...check.shown, pair] : check.shown })
  }, [check, s])

  function browse() {
    if (mode === 'pick') {
      update(defaultBrowse)
      window.scrollTo(0,0)
    } else change({ ...list, mode: 'pick' })
  }

  function bookmark(id: string) {
    change({ ...s, unranked: unranked.has(id)
      ? s.unranked.filter(item => item !== id) : [...s.unranked, id] })
  }

  useEffect(() => {
    if (mode !== 'pick') return
    const remember = () => scrollMemory.set(tab, window.scrollY)
    window.addEventListener('scroll', remember)
    return () => window.removeEventListener('scroll', remember)
  }, [mode, tab])

  useEffect(() => {
    window.scrollTo(0, mode === 'pick' ? scrollMemory.get(tab) ?? 0 : 0)
    heading.current?.focus({ preventScroll: true })
    if (fresh && round?.placed) {
      document.querySelector('.insert-slot')?.scrollIntoView({ block: 'nearest' })
    }
  }, [mode, session?.steps.length, check?.pair, check?.conflict, check?.over])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !modal &&
        input.current && document.activeElement !== input.current) {
        event.preventDefault()
        input.current.focus()
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [modal])
  // Keys must follow the pair on screen, never the previous one.
  useLayoutEffect(() => {
    if (mode !== 'compare' || modal || !round?.pending.length) return
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      const vote: Vote | undefined = key === 'arrowleft' ? round.reversed ? 'below' : 'above' :
        key === 'arrowright' ? round.reversed ? 'above' : 'below' :
        key === '=' ? 'tie' : key === 's' ? 'skip' : undefined
      if (vote) change(choose(s, vote))
      else if (key === 'u' && session!.steps.length > 1) change(undo(s))
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [s, modal])
  useLayoutEffect(() => {
    if (mode !== 'list' || modal || !check?.pair || check.over) return
    const { upper, lower, reversed } = check.pair
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'u') undoCheck()
      else if (check.conflict) return
      else if (key === 'arrowleft') answerCheck(reversed ? lower : upper)
      else if (key === 'arrowright') answerCheck(reversed ? upper : lower)
      else if (key === 's') advance(check)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [check, s, modal])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 2700)
    return () => clearTimeout(timer)
  }, [message])

  function toggle(id: string) {
    if (paused) {
      setMessage('Resume or cancel your comparison to pick new titles.')
      return
    }
    if (picks.includes(id)) change({ ...s, picks: picks.filter(p => p !== id) })
    else if (picks.length < 3) change({ ...s, picks: [...picks, id] })
    else setMessage('Remove a pick to choose a different ' + name + '.')
  }

  function addManual(data: FormData) {
    const title = String(data.get('title')).trim()
    if (!title) return
    const work = { id: 'custom-' + crypto.getRandomValues(new Uint32Array(4)).join('-'), title, image: '', source: '',
      creator: String(data.get('creator')).trim(), year: Number(data.get('year')) }
    const existing = all.find(w => fold(w.title) === fold(title) &&
      (!work.year || work.year === w.year) && (!music || !work.creator || fold(w.creator) === fold(work.creator)))
    const id = existing?.id ?? work.id
    if (existing && ranked.includes(existing.id)) {
      setModal(existing)
      return
    }
    const select = picks.length < 3 && !picks.includes(id)
    change({ ...s, custom: existing ? s.custom : [work, ...s.custom], picks: select ? [...picks, id] : picks })
    close()
    update(defaultBrowse)
    window.scrollTo(0, 0)
    if (!select) setMessage('In your catalog. Remove a pick to change your selection.')
  }

  function pickView() {
    const canRank = picks.length >= (initial ? 2 : 1)
    return <>
      <main className="wrap browse">
        <section className="intro">
          <div>
            <h1 ref={heading} tabIndex={-1}>{
              filters.scope === 'imported' ? 'Your Letterboxd films' :
              filters.scope === 'saved' ? 'Saved ' + name + 's' :
              initial && !paused ? <>Pick <em>3</em> {name}s</> : <>Browse {name}s</>}</h1>
            <p>{paused ? 'Your comparison is paused. Resume when you’re ready.' : initial ? 'Choose ' + (music ? 'albums you’ve heard' : name + 's you’ve seen') + ', then compare them head-to-head.' :
              'Pick up to three to slot into your rankings.'}</p>
          </div>
          <div className="tools">
            <label className="search">
              <Search size={19} />
              <input type="search" ref={input} aria-label={'Search ' + name + 's'} placeholder={music ? 'Search albums or artists' : 'Search ' + name + 's'} value={query} onChange={e => update({query:e.target.value,shuffle:0})} />
              {!query && <kbd>/</kbd>}
            </label>
            <button className="icon shuffle" aria-label="Shuffle suggestions" title="Shuffle suggestions" onClick={() => {
              update({query:'', shuffle:Math.floor(Math.random()*2**31)})
            }}><Shuffle size={19} /></button>
          </div>
        </section>
        {lastImport && <div className="imported" role="status">
          <span>{lastImport.count ? lastImport.count.toLocaleString() + (lastImport.count === 1 ? ' film added' : ' films added') : 'Already in your library'}</span>
          <div>
            <button className="text" aria-label="Undo import" onClick={() => {
              if (change(lastImport.before)) update(defaultBrowse)
            }}><Undo2 size={16}/>Undo</button>
            {!initial && list.unranked.length > 0 && <button className="text start" onClick={() =>
              change(begin({ ...list, mode: 'list' }, [list.unranked[0]]))}>Start ranking <ArrowRight size={16}/></button>}
          </div>
        </div>}
        <Catalog {...{name, live, all, filters, update, imported, ranks, picks, toggle, bookmark, paused}}
          saved={unranked} details={setModal} manual={() => setModal('add')}
          openImport={tab === 'movies' && !paused ? () => setModal('import') : undefined}/>
      </main>
      <footer>
        {message && <div className="toast" role="status">{message}</div>}
        {paused ? <div className="wrap tray paused"><span>Comparison paused</span>
          <button className="primary" onClick={() => change({...s,mode:'compare'})}>Resume <ArrowRight size={17}/></button></div> :
        <div className="wrap tray">
          <div className="slots">
            {[0, 1, 2].map(i => picks[i] ?
              <button key={picks[i]} aria-label={'Remove ' + get(picks[i]).title} onClick={() => toggle(picks[i])}>
                <Art work={get(picks[i])} /><span><X size={12}/></span>
              </button>
              : <span className="empty" key={i}><Plus size={15}/></span>)}
          </div>
          <span className="count" aria-live="polite"><b>{picks.length}</b> / 3 <span>selected</span></span>
          {picks.length > 0 && <button className="clear text" onClick={() => change({ ...s, picks: [] })}>Clear</button>}
          <div className="tray-actions">
            {picks.length > 0 && <button className="text save" aria-label="Save unranked" title="Save unranked" onClick={() =>
              change({ ...s, unranked: [...new Set([...s.unranked, ...picks])], picks: [], mode: 'list' })}>
              <Bookmark size={18}/><span>Save for later</span>
            </button>}
            <button className="primary" disabled={!canRank} onClick={() => change(begin(s, picks))}>
              <span>Compare<span> picks</span></span><ArrowRight size={19} />
            </button>
          </div>
        </div>}
      </footer>
    </>
  }

  function compareView() {
    if (!round || !session) return null
    const group = round.groups[pivot(round)]
    const pair = [[round.pending[0]], group]
    if (round.reversed) pair.reverse()
    const budget = remaining(round)
    const hint = round.omitted.length ? 'Skipped. Try this pair instead.' :
      budget === 1 ? 'One last comparison.' : 'Up to ' + budget + ' comparisons left.'
    const vote = (v: Vote) => change(choose(s, v))
    return <main className="focus compare">
      <div className="toolbar">
        <button className="text" onClick={() => change(cancel(s))}><ArrowLeft size={18}/>{session.origin === 'pick' ? 'Edit picks' : 'Cancel'}</button>
        <span className="keys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> choose <kbd>=</kbd> tie <kbd>S</kbd> skip</span>
        <button className="text" disabled={session.steps.length < 2} onClick={() => change(undo(s))}><Undo2 size={17}/>Undo</button>
      </div>
      <h1 ref={heading} tabIndex={-1}>Which do you prefer?</h1>
      <p>{group.length > 1 ? 'These titles share a place. Compare them as a group.' : hint}</p>
      <div className="duel">
        {pair.map(ids => <button className="choice" key={ids.join()} onClick={() =>
          vote(ids === group ? 'below' : 'above')}>
          <span className="cover">
            <Art work={get(ids[0])}/>
            {ids.length > 1 && <span className="tied">{ids.length} tied</span>}
          </span>
          <span className="title">{ids.map(id => get(id).title).join(' + ')}</span>
          <span className="meta">{ids.length === 1 ? notes(get(ids[0])) : 'Shared rank'}</span>
        </button>)}
        <span className="vs" aria-hidden="true">vs</span>
      </div>
      <div className="compare-actions">
        <button className="outline" onClick={() => vote('tie')}><Equal size={19}/>Rank equally</button>
        <button className="outline" onClick={() => vote('skip')}><SkipForward size={17}/>Skip</button>
      </div>
      <button className="text pause" onClick={() => change({ ...s, mode: 'list' })}>Finish later</button>
          </main>
  }

  function checkView() {
    const canUndo = !!check!.conflict || !!check!.back && (!check!.back.repairing || (session?.steps.length ?? 0) > 1)
    return <CheckView {...{ get, ranks, heading }} check={check!} pick={answerCheck}
      fix={id => {
        setCheck({ ...check!, repairing: true })
        change(repair(list, check!.pair!, id))
      }}
      pass={() => advance(check!)} leave={() => advance(check!, { count: check!.count + 1 })}
      undo={canUndo ? undoCheck : undefined}
      again={() => advance({ ...check!, count: 0, moved: 0 })} done={() => setCheck(undefined)}/>
  }

  function listView() {
    const first = !saved.length && !paused
    const placed = fresh && round?.placed
    const position = placed && list.groups.find(g => g.includes(placed))
    const number = position ? ranked.indexOf(position[0]) + 1 : 0
    const goPick = () => {
      update(defaultBrowse)
      scrollMemory.set(tab, 0)
      browse()
    }
    // Imports can leave hundreds of titles waiting, so the next one stays in reach.
    const next = !paused && !initial ? list.unranked[0] : undefined
    const options = choices(saved.map(get))
    const long = saved.length > 10 && !paused
    const fits = matcher(long ? find : noFind)
    const waiting = list.unranked.filter(id => fits(get(id)))
    const finding = long && !!(find.query.trim() || find.genre || find.decade)
    const matching = ranked.filter(id => fits(get(id))).length
    return <><main className={'focus library' + (next ? ' queued' : '')}>
      <div className="list-top">
        <h1 tabIndex={-1} ref={heading}>My {name} rankings</h1>
        <div className="list-actions">{!paused && !first && <button className={next ? 'outline' : 'primary'} onClick={goPick}><Plus size={18}/>Add {name}s</button>}
          {tab === 'movies' && !paused && <button className="text" onClick={() => setModal('import')}><Upload size={16}/>Import Letterboxd</button>}
        </div>
      </div>
      {paused && <div className="resume">
        <div><strong>Comparison in progress</strong>
          <p>{session!.ids.map(id => get(id).title).join(' · ')}</p></div>
        <button className="primary" onClick={() => change({ ...s, mode: 'compare' })}>Resume <ArrowRight size={17}/></button>
      </div>}
      {first && <div className="blank">
        <ListOrdered size={40}/>
        <h2>Start your first list</h2>
        <p>Pick two or three {name}s to compare, or save one for later.</p>
        <button className="primary" onClick={goPick}>Pick {name}s<ArrowRight size={18}/></button>
      </div>}
      {!paused && !first && <div className="toolbar">
        <span role="status">{placed ? get(placed).title + ' placed #' + number :
          (finding ? matching.toLocaleString() + ' of ' : '') + ranked.length.toLocaleString() + ' ranked'}</span>
        <div className="acts">
          {session && session.steps.length > 1 &&
            <button className="text" onClick={() => change(undo(s))}><Undo2 size={17}/>Undo</button>}
          {list.groups.length > 4 && <button className="text" onClick={() => setCheck({ count: 0, moved: 0, shown: [] })}><ListChecks size={17}/>Double-check</button>}
          {matching > 0 && <button className="text" onClick={() => setModal('share')}><Share2 size={16}/>Share</button>}
        </div>
      </div>}
      {long && <div className="filters">
        <label className="search">
          <Search size={18}/>
          <input type="search" ref={input} aria-label="Search my rankings" placeholder="Search my rankings" value={find.query}
            onChange={e => setFind({ ...find, query: e.target.value })}/>
          {!find.query && <kbd>/</kbd>}
        </label>
        {!!options.genres.length && <label className="filter">
          <select aria-label="Genre" value={find.genre} onChange={e => setFind({ ...find, genre: e.target.value })}>
            <option value="">Genre</option>
            {options.genres.map(g => <option key={g}>{g}</option>)}
          </select><ChevronDown size={15}/>
        </label>}
        <label className="filter">
          <select aria-label="Decade" value={find.decade} onChange={e => setFind({ ...find, decade: e.target.value })}>
            <option value="">Decade</option>
            {options.decades.map(d => <option value={d} key={d}>{d}s</option>)}
          </select><ChevronDown size={15}/>
        </label>
      </div>}
      {finding && !matching && !waiting.length && <p className="online">Nothing in your list matches.
        <button className="text" onClick={() => setFind(noFind)}>Clear</button></p>}
      {list.groups.map(group => group.filter(id => fits(get(id))).map(id => {
        const work = get(id)
        return <div key={id} className={placed === id ? 'insert-slot' : undefined}>
          <button className={'rank-row' + (placed === id ? ' inserted' : '')}
            onClick={() => setModal(work)}>
          <strong className="number">{ranked.indexOf(group[0]) + 1}</strong>
          <span className="mini"><Art work={work}/></span>
          <span className="info"><span className="title">{work.title}</span><span className="meta">{notes(work)}</span></span>
          {group.length > 1 && <span className="tie">Tied</span>}
          <ChevronRight size={19}/>
          </button>
        </div>
      }))}
      {!!waiting.length && <>
        <div className="saved-head"><h2>Unranked <span>{waiting.length}</span></h2>
          {!paused && initial && list.unranked.length > 1 && <button className="text" onClick={() =>
            change(begin(list, list.unranked.slice(0, 3)))}>Compare saved picks <ArrowRight size={16}/></button>}
        </div>
        {waiting.slice(0,showSaved).map(id => <button className="later" key={id} onClick={() => setModal(get(id))}>
          <span className="mini"><Art work={get(id)}/></span>
          <span className="info"><span className="title">{get(id).title}</span><span className="meta">{notes(get(id))}</span></span>
          <ChevronRight size={19}/>
        </button>)}
        {waiting.length > showSaved && <button className="outline more" onClick={() =>
          setShowSaved(showSaved + 48)}>Show more saved</button>}
      </>}
      <div className="local"><HardDrive size={16}/>{error ? 'Changes could not be saved' : signedIn ? syncText(account) : 'Saved in this browser'}
        {accountsEnabled && account.status === 'out' && <button className="text" onClick={() => setModal('account')}>Sign in to sync</button>}
        <button className="text" onClick={() => setModal('backup')}>Back up</button></div>
    </main>
    {next && <footer><div className="wrap tray queue">
      <span className="mini"><Art work={get(next)} key={next}/></span>
      <span className="info"><span className="meta">Up next · {list.unranked.length.toLocaleString()} to rank</span>
        <span className="title">{get(next).title}</span></span>
      <div className="tray-actions">
        {list.unranked.length > 1 && <button className="text" onClick={() => change(postpone(list, next))}>Not now</button>}
        <button className="primary" aria-label="Rank next" onClick={() => change(begin(list, [next]))}><span>Rank<span> next</span></span><ArrowRight size={18}/></button>
      </div>
    </div></footer>}
    </>
  }

  function details(w: Work) {
    const history = list.decisions.filter(d => d.id === w.id || d.against.includes(w.id))
    const isRanked = ranked.includes(w.id)
    const candidates = initial ? list.unranked.filter(id => id !== w.id).slice(0, 2) : []
    const canRank = isRanked ? ranked.length > 1 : !initial || candidates.length > 0
    return <Dialog title={w.title} close={close}>
      <p>{notes(w)}</p>
      {history.length > 0 && <><h3>Your comparisons</h3>
        {history.map((d, i) => {
          const own = d.id === w.id
          const other = own ? d.against : [d.id]
          const won = own ? d.vote === 'above' : d.vote === 'below'
          return <p key={i}>{d.vote === 'tie' ? 'Tied with ' : won ? 'Picked over ' : 'Placed below '}
            <strong>{other.map(id => get(id).title).join(' + ')}</strong></p>
        })}
      </>}
      {paused ? <p>Finish or cancel your comparison to make changes.</p> : <>
        <div className="dialog-actions">
          <button className="primary" onClick={() => {
            close()
            if (canRank) change(begin(list, [w.id, ...candidates]))
            else if (isRanked) change({ ...list, mode: 'pick' })
            else change({ ...list, mode: 'pick', picks: [w.id, ...list.picks.filter(x => x !== w.id).slice(0, 2)] })
          }}><RotateCcw size={18}/>{canRank ? isRanked ? 'Place again' : 'Rank now' : 'Pick more to compare'}</button>
          <button className="text" onClick={() => {
            change(remove(list, w.id))
            close()
          }}><Trash2 size={17}/>Remove from list</button>
        </div>
      </>}
      {w.source && <a className="credit" target="_blank" rel="noreferrer" href={w.source}>{w.source.includes('themoviedb') ? 'View on TMDB' : w.source.includes('musicbrainz') ? 'View on MusicBrainz' : 'Artwork source'}<ExternalLink size={14}/></a>}
    </Dialog>
  }

  return <div className={tab}>
    <header><div className="wrap navbar">
      <button className="brand" aria-label="Slottd home" onClick={browse}><img src="/mark.svg" alt="" />slottd</button>
      <nav aria-label="Media">{keys.map(key => {
        const { label, icon: Icon } = media[key]
        return <a href={'#' + key} key={key} aria-current={key === tab ? 'page' : undefined}><Icon size={18}/>{label}</a>
      })}</nav>
      <div className="menu">
        <button className={'my-list explore' + (mode === 'pick' ? ' active' : '')} onClick={browse}>
          <Compass size={18}/>Browse</button>
        <button className={'my-list' + (mode === 'list' ? ' active' : '')}
          onClick={() => { setCheck(undefined); change({ ...s, mode: 'list' }) }}><ListOrdered size={19}/>My rankings</button>
        {accountsEnabled && <button className={'icon account' + (signedIn ? ' active' : '')} title="Account"
          aria-label={conflict || account.notice ? 'Account, needs attention' : 'Account'} onClick={() => setModal('account')}>
          <CircleUser size={22}/>{(conflict || account.notice) && <i/>}</button>}
        <button className={'icon help' + (accountsEnabled ? ' extra' : '')} aria-label="How it works" title="How it works" onClick={() => setModal('help')}><CircleHelp size={21}/></button>
      </div>
    </div></header>
    {error && <div role="alert" className="error">Storage unavailable. Changes may be lost when you leave this tab.</div>}
    {conflict && !paused && <div className="wrap clash" role="status">
      <span>Your account has a different {name} order.</span>
      <button className="text" onClick={() => setModal('conflict')}>Choose one <ArrowRight size={16}/></button>
    </div>}
    {mode === 'pick' ? pickView() : mode === 'compare' ? compareView() : check && !paused ? checkView() : listView()}
    {modal === 'import' && <Dialog title="Import Letterboxd" close={close}>
      <ImportMovies shelf={list} works={all} commit={(next,count) => {
        if (!change(next, true)) return false
        setLastImport({before:s,count})
        scrollMemory.set(tab, 0)
        window.scrollTo(0,0)
        update({...defaultBrowse,scope:'imported'})
        close()
        return true
      }}/>
    </Dialog>}
    {modal === 'share' && <Dialog title="Share your ranking" close={close}>
      <SharePanel music={music} letterboxd={tab === 'movies'}
        entries={numbered(list.groups, get, matcher(find))}
        subject={[find.decade && find.decade + 's', find.genre.toLowerCase(), name + 's'].filter(Boolean).join(' ') + (find.query.trim() ? ' for “' + find.query.trim() + '”' : '')}/>
    </Dialog>}
    {modal === 'account' && <Dialog title={signedIn ? 'Your account' : 'Sync your lists'} close={close}>
      <AccountPanel backup={() => setModal('backup')} help={() => setModal('help')}
        review={conflict ? () => setModal('conflict') : undefined}/>
    </Dialog>}
    {modal === 'conflict' && conflict && <Dialog title="Which order is right?" close={close}>
      <ConflictPanel tab={tab} conflict={conflict} title={id => {
        const custom = [...conflict.mine.custom, ...conflict.theirs.custom].find(w => w.id === id)
        return custom?.title ?? get(id).title
      }} done={close}/>
    </Dialog>}
    {modal === 'backup' && <Dialog title="Back up your lists" close={close}>
      <Backup load={() => ({ ...Object.fromEntries(keys.map(key => [key, readShelf(key)])), [tab]: s }) as Shelves}/>
    </Dialog>}
    {modal === 'add' && <Dialog title={'Add ' + (music ? 'an ' : 'a ') + name} close={close}>
      <form onSubmit={e => {e.preventDefault(); addManual(new FormData(e.currentTarget))}}>
        <label>Title<input name="title" required pattern=".*\S.*" maxLength={120} defaultValue={query} /></label>
        <label>{music ? 'Artist' : tab === 'movies' ? 'Director' : 'Creator'}<input name="creator" maxLength={100}/></label>
        <label>Year<input name="year" type="number" min="1800" max="2100" /></label>
        <button className="primary">Add {name}<Plus size={18}/></button>
      </form>
    </Dialog>}
    {modal === 'help' && <Dialog title="How Slottd works" close={close}>
      <h3>Pick what you know</h3>
      <p>Start with two or three titles from one tab. Each tab has its own ranking. Browse popular titles, use the bookmark to save more for later, or add your own.</p>
      <h3>Choose between two</h3>
      <p>Tap the one you prefer. Rank equally shares a place. Skip tries a different pair or saves a title for later.</p>
      <h3>Double-check</h3>
      <p>One quick answer can put a title in the wrong spot. With five or more ranked, Double-check asks new pairs from your list and lets you move anything that looks wrong.</p>
      <h3>Make it yours</h3>
      <p>Tap a ranked title to see your decisions or place it again. New titles fit between existing ones. {signedIn ? 'Lists sync to your account.' : 'Lists stay in this browser.'} Artwork loads from external image providers.</p>
      <h3>Where titles come from</h3>
      <div className="tmdb"><img src="/tmdb.svg" alt="TMDB" width={92} height={12}/>
        <p>Movies and shows. This product uses the TMDB API but is not endorsed or certified by TMDB.</p></div>
      <p>Albums come from MusicBrainz, with covers from the Cover Art Archive. ListenBrainz helps order search results.</p>
      <div className="links">
        <button className="text" onClick={() => setModal('backup')}><HardDrive size={16}/>Back up or restore</button>
        <button className="text danger" onClick={() => setModal('reset')}><Trash2 size={16}/>Reset this tab</button>
      </div>
    </Dialog>}
    {modal === 'reset' && <Dialog title={'Reset ' + media[tab].label + '?'} close={close}>
      <p>This clears your {name} picks, manual additions and rankings {signedIn ? 'here and in your account' : 'in this browser'}. Your other tabs stay as they are.</p>
      <div className="dialog-actions"><button className="outline" onClick={close}>Cancel</button>
        <button className="primary" onClick={() => { change(empty); update(defaultBrowse); scrollMemory.set(tab,0); window.scrollTo(0,0); close() }}>Reset this tab</button>
      </div>
    </Dialog>}
    {typeof modal === 'object' && details(modal)}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
