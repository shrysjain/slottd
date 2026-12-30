import { useState } from 'react'
import { ArrowRight, CircleHelp, HardDrive, LogOut, Mail, RefreshCw, Trash2 } from 'lucide-react'
import { deleteAccount, finishSignIn, sendLink, signOut, syncNow, unsaved, useAccount, type Account } from './account'
import type { Tab } from './backup'
import type { Choice, Conflict } from './sync'
import type { Lists } from './merge'

export function syncText({ sync, conflicts }: Account) {
  if (sync === 'syncing') return 'Syncing…'
  if (sync === 'offline') return 'Offline. Changes will sync later'
  if (sync === 'failed') return 'Couldn’t sync. Changes are saved here'
  return Object.keys(conflicts).length ? 'Waiting for your choice' : 'Synced to your account'
}

export function AccountPanel({ backup, help, review }: { backup: () => void; help: () => void; review?: () => void }) {
  const account = useAccount()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<'out' | 'delete'>()
  const links = <div className="links">
    <button className="text" onClick={backup}><HardDrive size={16}/>Back up or restore</button>
    <button className="text" onClick={help}><CircleHelp size={16}/>How Slottd works</button>
  </div>

  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await task() } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  if (account.status === 'loading') return <p>Checking your account…</p>
  if (account.link) return <>
    <p>{account.status === 'in' ? <>You’re signed in as <strong>{account.email}</strong>. Sign out first to use a link for another account.</> :
      'Your link is ready. The lists in this browser will sync to that account.'}</p>
    {error && <p className="warning" role="alert">{error}</p>}
    {account.status !== 'in' && <div className="dialog-actions">
      <button className="primary" disabled={busy} onClick={() => void run(() => finishSignIn(account.link!))}>
        {busy ? 'Signing in…' : 'Finish signing in'} <ArrowRight size={18}/></button>
    </div>}
  </>
  if (account.status === 'out') return <>
    {sent ? <div role="status">
      <p>We sent a sign-in link to <strong>{sent}</strong>. Open it in this browser.</p>
      <button className="text" onClick={() => setSent('')}>Use a different email</button>
    </div> : <form onSubmit={e => {
      e.preventDefault()
      void run(async () => { await sendLink(email.trim()); setSent(email.trim()) })
    }}>
      {account.notice && <p className="warning" role="alert">{account.notice}</p>}
      <p>Keep your rankings on every device. The lists in this browser come with you.</p>
      <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></label>
      {error && <p className="warning" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a link'}<Mail size={18}/></button>
    </form>}
    {links}
  </>

  if (confirm === 'out') {
    const names = unsaved()
    return <>
      <p>{names.length ? <>Changes in <strong>{names.join(' and ')}</strong> haven’t reached your account{account.sync === 'syncing' && ' yet'}. Signing out {account.sync === 'syncing' ? 'now ' : ''}deletes them.</> :
        'Your lists stay in your account and are removed from this browser.'}</p>
      <div className="dialog-actions">
        <button className="outline" onClick={() => setConfirm(undefined)}>Cancel</button>
        <button className="primary" disabled={busy} onClick={() => void run(async () => {
          await signOut(); setConfirm(undefined)
        })}>{names.length ? 'Sign out anyway' : 'Sign out'}</button>
      </div>
    </>
  }
  if (confirm === 'delete') return <>
    <p>This permanently deletes the account for <strong>{account.email}</strong> and its synced lists. The copy in this browser stays.</p>
    {error && <p className="warning" role="alert">{error}</p>}
    <div className="dialog-actions">
      <button className="outline" onClick={() => setConfirm(undefined)}>Cancel</button>
      <button className="primary" disabled={busy} onClick={() => void run(async () => {
        await deleteAccount(); setConfirm(undefined)
      })}>Delete account</button>
    </div>
  </>
  return <>
    <p><strong>{account.email}</strong></p>
    <p role="status">{syncText(account)}{account.synced && account.sync === 'idle' && !review &&
      ' at ' + account.synced.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p>
    <div className="dialog-actions">
      {review ? <button className="primary" onClick={review}>Choose an order <ArrowRight size={17}/></button> :
        <button className="outline" disabled={account.sync === 'syncing'} onClick={() => void syncNow()}><RefreshCw size={17}/>Sync now</button>}
      <button className="outline" onClick={() => {
        if (unsaved().length) void syncNow()
        setConfirm('out')
      }}><LogOut size={17}/>Sign out</button>
    </div>
    {links}
    <button className="text danger" onClick={() => setConfirm('delete')}><Trash2 size={16}/>Delete account</button>
  </>
}

export function ConflictPanel({ tab, conflict, title, done }: {
  tab: Tab; conflict: Conflict; title: (id: string) => string; done: () => void
}) {
  const side = (choice: Choice, label: string, lists: Lists) => <button className="side" onClick={() => {
    void syncNow({ [tab]: choice })
    done()
  }}>
    <span><strong>{label}</strong><span className="meta">{lists.groups.flat().length.toLocaleString()} ranked</span></span>
    <ol>{lists.groups.flat().slice(0, 5).map(id => <li key={id}>{title(id)}</li>)}</ol>
    <span className="keep">Keep this order</span>
  </button>
  return <>
    <p>Pick the ranking to keep. Titles found only in the other one move to Unranked.</p>
    <div className="sides">
      {side('mine', 'This device', conflict.mine)}
      {side('theirs', 'Your account', conflict.theirs)}
    </div>
  </>
}
