import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { BACKUP_LIMIT, packBackup, readBackup, shelfKey, tabs, type Shelves } from './backup'

function count(shelves: Shelves) {
  return tabs.map(tab => {
    const { groups, unranked } = shelves[tab]
    return (groups.flat().length + unranked.length).toLocaleString() + ' ' + (tab === 'music' ? 'albums' : tab)
  }).join(' · ')
}

export function Backup({ load }: { load: () => Shelves }) {
  const [found, setFound] = useState<ReturnType<typeof readBackup>>()
  const [error, setError] = useState('')

  function save() {
    const url = URL.createObjectURL(new Blob([packBackup(load())], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'slottd-backup-' + new Date().toISOString().slice(0, 10) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function open(file: File) {
    setError('')
    try {
      if (file.size > BACKUP_LIMIT) throw new Error('This file is too large to be a Slottd backup.')
      setFound(readBackup(await file.text()))
    } catch (e) { setError((e as Error).message) }
  }

  function restore(shelves: Shelves) {
    const previous = tabs.map(tab => localStorage.getItem(shelfKey(tab)))
    try {
      for (const tab of tabs) localStorage.setItem(shelfKey(tab), JSON.stringify(shelves[tab]))
    } catch {
      // All three tabs change together or not at all.
      tabs.forEach(tab => localStorage.removeItem(shelfKey(tab)))
      tabs.forEach((tab, i) => previous[i] !== null && localStorage.setItem(shelfKey(tab), previous[i]!))
      setFound(undefined)
      setError('This browser couldn’t save the backup. Your current lists are unchanged.')
      return
    }
    location.reload()
  }

  if (found) return <>
    <p>{found.date && 'Saved ' + found.date + '. '}{count(found.shelves)}.</p>
    <p>Restoring replaces everything now in this browser: {count(load())}.</p>
    <div className="dialog-actions">
      <button className="outline" onClick={() => setFound(undefined)}>Cancel</button>
      <button className="primary" onClick={() => restore(found.shelves)}>Replace my lists</button>
    </div>
  </>
  return <>
    <p>Your lists live only in this browser. Download a copy to keep them safe or move them to another device.</p>
    <div className="dialog-actions">
      <button className="primary" onClick={save}><Download size={18}/>Download backup</button>
      <label className="outline file"><Upload size={17}/>Restore
        <input aria-label="Slottd backup" type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0]
          if (file) void open(file)
          e.target.value = ''
        }}/>
      </label>
    </div>
    {error && <p className="warning" role="alert">{error}</p>}
  </>
}
