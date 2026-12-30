import type { Work } from './types.ts'

export type Entry = { rank: number; work: Work }

// Ties share a number, and numbering starts again for a filtered list.
export function numbered(groups: string[][], get: (id: string) => Work, keep: (w: Work) => boolean = () => true) {
  const entries: Entry[] = []
  for (const group of groups) {
    const rank = entries.length + 1
    for (const id of group) if (keep(get(id))) entries.push({ rank, work: get(id) })
  }
  return entries
}

export const asText = (heading: string, entries: Entry[], music: boolean) => [heading,
  ...entries.map(({ rank, work }) => rank + '. ' + work.title +
    (music && work.creator ? ' by ' + work.creator : work.year ? ' (' + work.year + ')' : ''))].join('\n')

const cell = (value: string | number) => /[",\n]/.test(String(value)) ? '"' + String(value).replaceAll('"', '""') + '"' : String(value)

// Letterboxd matches films by these IDs first, and keeps the file's order.
export function asLetterboxd(entries: Entry[]) {
  const rows = entries.map(({ work }) => [
    /^tm-(\d+)$/.exec(work.id)?.[1] ?? /themoviedb\.org\/movie\/(\d+)/.exec(work.source)?.[1] ?? '',
    /^m(tt\d+)$/.exec(work.id)?.[1] ?? '', work.title, work.year || ''])
  return [['tmdbID', 'imdbID', 'Title', 'Year'], ...rows].map(row => row.map(cell).join(',')).join('\n') + '\n'
}

async function artwork(work: Work) {
  if (!work.image) return undefined
  // The copy the page already cached can be shown but not drawn, so ask again.
  try {
    const response = await fetch(work.image, { cache: 'reload', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15_000) })
    if (response.ok) return await createImageBitmap(await response.blob())
  } catch { /* A title card is drawn instead. */ }
}

function lines(ctx: CanvasRenderingContext2D, text: string, width: number, most: number) {
  const out: string[] = []
  let line = ''
  const fits = (value: string) => ctx.measureText(value).width <= width
  const trim = (value: string) => {
    while (value && !fits(value + '…')) value = value.slice(0, -1)
    return value.trimEnd() + '…'
  }
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word
    if (fits(next)) line = next
    else if (out.length === most - 1) return [...out, trim(next)]
    else { if (line) out.push(line); line = fits(word) ? word : trim(word) }
  }
  return [...out, line]
}

export async function draw(heading: string, entries: Entry[], music: boolean): Promise<Blob> {
  await Promise.all(['800 60px Manrope', '720 24px Manrope'].map(font => document.fonts.load(font)))
  const pictures = await Promise.all(entries.map(e => artwork(e.work)))
  const size = 1080, edge = 60, gap = 24
  const columns = entries.length <= 4 ? Math.max(3, entries.length) : 5
  const width = (size - edge * 2 - gap * (columns - 1)) / columns
  const height = music ? width : width * 1.5
  const row = height + 106
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = '800 60px Manrope'
  const title = lines(ctx, heading, size - edge * 2, 2)
  const top = edge + title.length * 70 + 36
  canvas.width = size
  canvas.height = Math.round(top + row * Math.ceil(entries.length / columns) + 74)
  ctx.fillStyle = '#101113'
  ctx.fillRect(0, 0, size, canvas.height)
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#f5f5f6'
  ctx.font = '800 60px Manrope'
  ctx.letterSpacing = '-2px'
  ctx.wordSpacing = '6px'
  title.forEach((line, i) => ctx.fillText(line, edge, edge + i * 70))
  ctx.letterSpacing = '0px'
  ctx.wordSpacing = '0px'
  entries.forEach(({ rank, work }, i) => {
    const x = edge + (i % columns) * (width + gap), y = top + Math.floor(i / columns) * row
    const picture = pictures[i]
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, 14)
    ctx.clip()
    ctx.fillStyle = '#2a2f3c'
    ctx.fillRect(x, y, width, height)
    if (picture) {
      const scale = Math.max(width / picture.width, height / picture.height)
      const w = picture.width * scale, h = picture.height * scale
      ctx.drawImage(picture, x + (width - w) / 2, y + (height - h) / 2, w, h)
    } else {
      ctx.fillStyle = '#ffedae'
      ctx.font = '720 24px Manrope'
      lines(ctx, work.title, width - 28, 5).forEach((line, n) => ctx.fillText(line, x + 14, y + 18 + n * 30))
    }
    ctx.restore()
    ctx.font = '800 26px Manrope'
    const badge = Math.max(44, ctx.measureText(String(rank)).width + 24)
    ctx.fillStyle = '#ffda57'
    ctx.beginPath()
    ctx.roundRect(x + 10, y + height - 54, badge, 44, 10)
    ctx.fill()
    ctx.fillStyle = '#171612'
    ctx.textAlign = 'center'
    ctx.fillText(String(rank), x + 10 + badge / 2, y + height - 46)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#f5f5f6'
    ctx.font = '720 22px Manrope'
    lines(ctx, work.title, width, 2).forEach((line, n) => ctx.fillText(line, x, y + height + 14 + n * 28))
  })
  ctx.fillStyle = '#ffda57'
  ctx.font = '800 32px Manrope'
  ctx.fillText('slottd', edge, canvas.height - 74)
  ctx.fillStyle = '#a3a5ae'
  ctx.font = '500 20px Manrope'
  ctx.textAlign = 'right'
  ctx.fillText(music ? 'Covers: Cover Art Archive' : 'Posters: TMDB', size - edge, canvas.height - 66)
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No image')), 'image/png'))
}

export function download(content: Blob, name: string) {
  const url = URL.createObjectURL(content)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
