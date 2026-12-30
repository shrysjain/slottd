import { Unzip, UnzipInflate, unzipSync } from 'fflate'
import Papa from 'papaparse'

export interface Film {
  title: string
  year: number
  uri: string
}

export interface LetterboxdImport {
  films: Film[]
  skipped: number
  duplicates: number
  filename: string
}

const CSV_LIMIT = 4 * 1024 * 1024
const ZIP_LIMIT = 32 * 1024 * 1024
const ROW_LIMIT = 20_000
const historyFiles = ['watched.csv', 'ratings.csv', 'diary.csv']
const tooLarge = 'Choose a CSV up to 4 MB or an export ZIP up to 32 MB.'
const badArchive = 'Could not read this ZIP. Try exporting again or select watched.csv directly.'

class FormatError extends Error {}

// Inspect the directory without decompressing entries. Select history only,
// ignoring private account files, nested lists and traversal paths.
function fromZip(zip: Uint8Array) {
  const candidates = new Map<string, { path: string; size: number }>()
  let entries = 0
  try {
    unzipSync(zip, { filter(entry) {
      if (++entries > 5000) throw new FormatError('Too many ZIP entries. Select watched.csv directly.')
      const parts = entry.name.split('/')
      const name = parts.at(-1)!.toLowerCase()
      if (!historyFiles.includes(name) || parts.length > 2 ||
          (parts.length === 2 && (!/^[^.:/\\\x00][^:/\\\x00]*$/.test(parts[0]) ||
            /^(lists|likes|__macosx)$/i.test(parts[0])))) return false
      if (candidates.has(name)) throw new FormatError('Multiple history files found. Select one CSV directly.')
      candidates.set(name, { path: entry.name, size: entry.originalSize })
      return false
    } })
    const filename = historyFiles.find(name => candidates.has(name))
    if (!filename) throw new FormatError('No watched.csv, ratings.csv or diary.csv found. For a custom list, select its CSV directly.')
    const target = candidates.get(filename)!
    if (target.size > CSV_LIMIT) throw new FormatError(tooLarge)

    // Cap actual decoded bytes too, even if an entry understates its size.
    const bytes = new Uint8Array(target.size)
    let offset = 0
    let complete = false
    const stream = new Unzip(entry => {
      if (entry.name !== target.path || complete) return
      entry.ondata = (error, data, final) => {
        if (error || offset + data.length > bytes.length) throw new FormatError(badArchive)
        bytes.set(data, offset)
        offset += data.length
        complete = final
      }
      entry.start()
    })
    stream.register(UnzipInflate)
    for (let i = 0; i < zip.length && !complete; i += 4096) {
      stream.push(zip.subarray(i, i + 4096), i + 4096 >= zip.length)
    }
    if (!complete || offset !== bytes.length) throw new FormatError(badArchive)
    return { filename, bytes }
  } catch (error) {
    if (error instanceof FormatError) throw error
    throw new FormatError(badArchive)
  }
}

// Short diary links point to a person's entry, not necessarily the film.
function filmUri(raw: string, diary: boolean) {
  const url = raw.trim().split(/[?#]/, 1)[0]
  const film = /^https?:\/\/(?:www\.)?letterboxd\.com\/film\/([\w%-]+)\/?$/i.exec(url)
  if (film) return 'https://letterboxd.com/film/' + film[1] + '/'
  const short = /^https?:\/\/boxd\.it\/([a-z0-9]+)\/?$/i.exec(url)
  return !diary && short ? 'https://boxd.it/' + short[1] : ''
}

function parseHistory(csv: string, filename: string): LetterboxdImport {
  const result: LetterboxdImport = { films: [], skipped: 0, duplicates: 0, filename }
  const uris = new Set<string>()
  const titles = new Set<string>()
  let header: { name: number; year: number; uri: number; diary: boolean; width: number } | undefined
  let rows = 0
  Papa.parse<string[]>(csv, {
    delimiter: ',',
    skipEmptyLines: 'greedy',
    step({ data, errors }) {
      if (errors.length) throw new FormatError('Malformed CSV. Try a fresh Letterboxd export.')
      if (!header) {
        // List exports put the actual film headers after list metadata.
        const columns = data.map(x => x.trim().toLowerCase())
        const name = columns.indexOf('name')
        const year = columns.indexOf('year')
        if (name < 0 || year < 0) return
        const uri = columns.findIndex(x => ['letterboxd uri', 'uri', 'url'].includes(x))
        const diary = /^diary\.csv$/i.test(filename) || columns.includes('watched date') || columns.includes('rewatch')
        header = { name, year, uri, diary, width: columns.length }
        return
      }
      if (++rows > ROW_LIMIT) throw new FormatError('Choose a file with at most 20,000 film rows.')
      const title = data[header.name]?.trim().replace(/\s+/g, ' ')
      const rawYear = data[header.year]?.trim()
      if (data.length !== header.width || !title || title.length > 512 ||
          (rawYear && !/^(18|19|20|21)\d{2}$/.test(rawYear))) {
        result.skipped++
        return
      }
      const year = Number(rawYear)
      const uri = filmUri(data[header.uri] ?? '', header.diary)
      const key = title.normalize('NFKC').toLowerCase() + ':' + year
      if ((uri && uris.has(uri)) || titles.has(key)) {
        result.duplicates++
        return
      }
      if (uri) uris.add(uri)
      titles.add(key)
      result.films.push({ title, year, uri })
    },
  })
  if (!header) throw new FormatError('Choose a Letterboxd CSV with Name and Year columns.')
  if (!result.films.length) throw new FormatError('No valid films found. Try another Letterboxd CSV.')
  return result
}

export async function readLetterboxd(file: File): Promise<LetterboxdImport> {
  const isZip = /\.zip$/i.test(file.name)
  if (!isZip && !/\.csv$/i.test(file.name)) throw new FormatError('Choose a Letterboxd CSV or ZIP file.')
  if (file.size > (isZip ? ZIP_LIMIT : CSV_LIMIT)) throw new FormatError(tooLarge)
  const input = new Uint8Array(await file.arrayBuffer())
  const { bytes, filename } = isZip ? fromZip(input) : { bytes: input, filename: file.name }
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new FormatError('Choose a CSV saved as UTF-8.')
  }
  return parseHistory(text, filename)
}
