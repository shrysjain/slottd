import { useEffect, useState } from 'react'
import { Copy, Download, FileDown, Share2 } from 'lucide-react'
import { asLetterboxd, asText, download, draw, type Entry } from './share'

interface Props {
  entries: Entry[]
  subject: string
  music: boolean
  letterboxd: boolean
}

export function SharePanel({ entries, subject, music, letterboxd }: Props) {
  const top = entries.slice(0, 10)
  const heading = 'My top ' + (top.length > 1 ? top.length + ' ' : '') + subject
  const name = 'slottd-' + heading.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')
  const [image, setImage] = useState<{ blob: Blob; url: string }>()
  const [failed, setFailed] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    let current = true, url = ''
    draw(heading, top, music).then(blob => {
      if (!current) return
      url = URL.createObjectURL(blob)
      setImage({ blob, url })
    }).catch(() => current && setFailed(true))
    return () => { current = false; URL.revokeObjectURL(url) }
  }, [])

  const file = image && new File([image.blob], name + '.png', { type: 'image/png' })
  const canShare = !!file && !!navigator.canShare?.({ files: [file] })
  async function copy() {
    try {
      await navigator.clipboard.writeText(asText(heading, top, music))
      setNote('Copied')
    } catch { setNote('This browser didn’t allow copying.') }
  }

  return <div className="share">
    {image ? <img src={image.url} alt={asText(heading, top, music)}/> :
      <p className="drawing" role="status">{failed ? 'The image couldn’t be made. You can still copy the list.' : 'Making your image…'}</p>}
    <div className="dialog-actions">
      {canShare && <button className="primary" onClick={() => navigator.share({ files: [file] }).catch(() => {})}><Share2 size={18}/>Share</button>}
      <button className={canShare ? 'outline' : 'primary'} disabled={!image} onClick={() => download(image!.blob, name + '.png')}><Download size={18}/>Save image</button>
      <button className="outline" onClick={copy}><Copy size={17}/>Copy as text</button>
    </div>
    {note && <p role="status">{note}</p>}
    {letterboxd && <>
      <h3>Take it to Letterboxd</h3>
      <p>Save all {entries.length.toLocaleString()} in order as a file, then import it into a Letterboxd list.</p>
      <button className="text" onClick={() => download(new Blob([asLetterboxd(entries)], { type: 'text/csv' }), 'slottd-for-letterboxd.csv')}><FileDown size={17}/>Save for Letterboxd</button>
    </>}
  </div>
}
