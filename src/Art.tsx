import { useState } from 'react'
import type { Work } from './types'

export function Art({ work }: { work: Work }) {
  const [failed, setFailed] = useState(false)
  const remote = work.image.startsWith('https://')
  const hue = Array.from(work.title).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 0)
  return work.image && !failed
    ? <img src={work.image} alt="" draggable={false} onError={() => setFailed(true)}
        referrerPolicy="no-referrer" loading={remote ? 'lazy' : 'eager'} decoding="async" />
    : <span className="fallback" style={{backgroundColor:'hsl(' + hue + ' 25% 24%)'}} aria-hidden="true">{work.title}</span>
}
