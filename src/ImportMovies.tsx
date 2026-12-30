import { useState } from 'react'
import { ArrowRight, FileUp, ExternalLink } from 'lucide-react'
import { readLetterboxd } from './letterboxd'
import { applyImport, matchFilms, type Match } from './importPlan'
import type { Shelf } from './library'
import type { Work } from './types'

type Preview = { filename: string; matches: Match[]; skipped: number; duplicates: number }
type Props = {
  shelf: Shelf
  works: Work[]
  commit: (next: Shelf, count: number) => boolean
}

export function ImportMovies({shelf, works, commit}: Props) {
  const [preview, setPreview] = useState<Preview>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [limit, setLimit] = useState(40)
  const [includeText, setIncludeText] = useState(true)
  const [excluded, setExcluded] = useState(new Set<string>())

  async function select(file: File) {
    setBusy(true)
    setError('')
    try {
      const {films, ...summary} = await readLetterboxd(file)
      setPreview({ ...summary, matches: matchFilms(shelf, works, films) })
      setLimit(40)
      setExcluded(new Set())
      setIncludeText(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to read this file.')
    } finally { setBusy(false) }
  }

  if (!preview) return <div className="import">
    <p>Bring your watched films or a list into Movies. You’ll review the matches before saving anything.</p>
    <label className="upload">
      <FileUp size={28}/>
      <strong>{busy ? 'Reading file…' : 'Choose a Letterboxd file'}</strong>
      <span>Account ZIP or individual CSV</span>
      <input aria-label="Letterboxd file" type="file" accept=".csv,.zip" disabled={busy}
        onChange={event => {
          const file = event.target.files?.[0]
          if (file) void select(file)
          event.target.value = ''
        }}/>
    </label>
    {error && <p className="warning" role="alert">{error}</p>}
    <p className="fine">Your file stays in this browser. We read the watched list from an export, or a ratings, diary or list CSV. We ignore scores and reviews.</p>
    <a href="https://support.letterboxd.com/hc/en-us/articles/15179196880911-Can-I-get-a-copy-of-my-account-data" className="credit" target="_blank" rel="noreferrer">How to export on desktop <ExternalLink size={15}/></a>
  </div>

  const {matches, skipped, duplicates, filename} = preview
  const selected = matches.filter(m => !excluded.has(m.work.id) && (includeText || m.status !== 'manual'))
  const manual = matches.filter(m => m.status === 'manual').length
  const existing = selected.filter(m => m.status === 'existing').length
  const count = selected.length - existing
  return <div className="import">
    <p className="fine">{filename} · {matches.length.toLocaleString()} unique films</p>
    <h3>{count.toLocaleString()} to add · {existing.toLocaleString()} already in your library</h3>
    <p className="fine">New films start unranked. Your existing placements stay put.</p>
    {(skipped > 0 || duplicates > 0) && <p className="fine">{duplicates} repeats and {skipped} invalid rows skipped.</p>}
    {manual > 0 && <label className="include"><input type="checkbox" checked={includeText} onChange={e => setIncludeText(e.target.checked)}/>
      Include {manual} without a unique match as text-only {manual === 1 ? 'film' : 'films'}
    </label>}
    <div className="review">
      {matches.slice(0, limit).map(({work, status, close}) => {
        const disabled = status === 'manual' && !includeText
        return <label key={work.id}>
          <input type="checkbox" checked={!disabled && !excluded.has(work.id)} disabled={disabled}
            onChange={() => {
              const next = new Set(excluded)
              if (next.has(work.id)) next.delete(work.id)
              else next.add(work.id)
              setExcluded(next)
            }}/>
          <span>{work.title} {work.year || ''}</span>
          <small>{close ? 'Close match' : status === 'existing' ? 'In library' : status === 'catalog' ? 'Matched' : 'Text only'}</small>
        </label>
      })}
      {matches.length > limit && <button className="text" onClick={() => setLimit(limit + 100)}>Show more films</button>}
    </div>
    {error && <p className="warning" role="alert">{error}</p>}
    <div className="dialog-actions">
      <button className="text" onClick={() => {setPreview(undefined);setError('')}}>Change file</button>
      <button className="primary" disabled={!selected.length} onClick={() => {
        if (!commit(applyImport(shelf, selected), count))
          setError('This browser couldn’t save the import. Try a smaller CSV or free up browser storage.')
      }}>{count ? 'Import ' + count.toLocaleString() : 'View in library'} <ArrowRight size={17}/></button>
    </div>
  </div>
}
