import { ArrowRight, Check as Tick, MoveDown, MoveUp, SkipForward, Undo2, X } from 'lucide-react'
import { Art } from './Art'
import { notes } from './browse'
import type { Pair } from './check'
import type { Work } from './types'

export const ROUND = 10
export interface Check {
  count: number
  moved: number
  shown: Pair[]
  pair?: Pair
  // The answer disagreed with the list, so ask which title is out of place.
  conflict?: boolean
  repairing?: boolean
  over?: boolean
  // What Undo returns to, and the title the last answer moved.
  back?: Check
  note?: string
}

interface Props {
  check: Check
  get: (id: string) => Work
  ranks: Map<string, number>
  heading: React.Ref<HTMLHeadingElement>
  pick: (id: string) => void
  fix: (id: string) => void
  pass: () => void
  leave: () => void
  undo?: () => void
  again: () => void
  done: () => void
}

export function CheckView({ check, get, ranks, heading, pick, fix, pass, leave, undo, again, done }: Props) {
  const { pair, conflict, over, count, moved, note } = check
  const bar = <div className="toolbar">
    <button className="text" onClick={done}><X size={18}/>Stop</button>
    {!over && !conflict && <span className="keys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> choose <kbd>S</kbd> skip</span>}
    <button className="text" disabled={!undo} onClick={undo}><Undo2 size={17}/>Undo</button>
  </div>
  if (over) return <main className="focus compare">{bar}
    <div className="blank">
      <Tick size={40}/>
      <h1 ref={heading} tabIndex={-1}>{count ? moved ? moved + (moved === 1 ? ' title moved' : ' titles moved') : 'Your order holds up' : 'Nothing left to check'}</h1>
      <p>{count ? count + (count === 1 ? ' matchup' : ' matchups') + ' checked. ' : ''}{check.pair || count >= ROUND ? '' : 'You’ve compared every useful pair for now.'}{note && ' ' + note}</p>
      <div className="dialog-actions">
        {count >= ROUND && <button className="outline" onClick={again}>Check {ROUND} more</button>}
        <button className="primary" onClick={done}>See my rankings<ArrowRight size={18}/></button>
      </div>
    </div>
  </main>
  if (!pair) return null
  const ids = [pair.upper, pair.lower]
  if (pair.reversed) ids.reverse()
  return <main className="focus compare">{bar}
    <h1 ref={heading} tabIndex={-1}>{conflict ? 'Which one is out of place?' : 'Which do you prefer?'}</h1>
    <p role="status">{conflict
      ? get(pair.lower).title + ' is ranked below ' + get(pair.upper).title + ' right now.'
      : note ?? 'Double-check ' + (count + 1) + ' of ' + ROUND}</p>
    <div className="duel">
      {ids.map(id => <button className="choice" key={id} onClick={() => conflict ? fix(id) : pick(id)}>
        <span className="cover"><Art work={get(id)}/>
          {conflict && <span className="tied">#{ranks.get(id)}</span>}</span>
        <span className="title">{get(id).title}</span>
        <span className="meta">{notes(get(id))}</span>
        {conflict && <span className="move">{id === pair.lower ? <><MoveUp size={16}/>Move up</> : <><MoveDown size={16}/>Move down</>}</span>}
      </button>)}
      <span className="vs" aria-hidden="true">{conflict ? 'or' : 'vs'}</span>
    </div>
    <div className="compare-actions">
      {conflict ? <button className="outline" onClick={leave}>Leave both</button> :
        <button className="outline" onClick={pass}><SkipForward size={17}/>Skip</button>}
    </div>
  </main>
}
