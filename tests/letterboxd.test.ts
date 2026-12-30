import { test } from 'node:test'
import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import { readLetterboxd } from '../src/letterboxd.ts'

const watched = 'Date,Name,Year,Letterboxd URI\n2025-01-02,Arrival,2016,https://boxd.it/aNGk'
const ratings = 'Date,Name,Year,Letterboxd URI,Rating\n2025-02-02,Heat,1995,https://boxd.it/2bg8,3.5'
const diary = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' +
  '2022-01-02,Heat,1995,https://boxd.it/xyz,3.5,,,2022-01-02\n' +
  '2023-01-02,Heat,1995,https://letterboxd.com/user/film/heat/,4,Yes,,2023-01-02'
const file = (csv: string, name = 'watched.csv') => new File([csv], name)
function archive(entries: Record<string, string>) {
  return new File([zipSync(Object.fromEntries(Object.entries(entries).map(
    ([name, csv]) => [name, strToU8(csv)]
  )))], 'letterboxd.zip')
}

test('reads watched CSV with BOM, quotes, missing year, remakes and malformed rows', async () => {
  const csv = [
    '\uFEFF' + watched.replace('\n', '\r\n'),
    '2025-05-05,"Paris, Texas",1984,https://letterboxd.com/film/paris-texas/?ref=1',
    '2025-05-05,"A ""new"" film",,',
    '2025-05-05,Dune,1984,',
    '2025-05-05,Dune,2021,',
    '2025-05-05,DUNE,2021,',
    '2025-05-05,L’arrivée,2016,https://boxd.it/aNGk',
    '2025-05-05,,2001,',
    '2025-05-05,Missing fields',
    '2025-05-05,Bad year,n/a,',
    '',
  ].join('\r\n')
  assert.deepEqual(await readLetterboxd(file(csv)), {
    films: [
      {title:'Arrival', year:2016, uri:'https://boxd.it/aNGk'},
      {title:'Paris, Texas', year:1984, uri:'https://letterboxd.com/film/paris-texas/'},
      {title:'A "new" film', year:0, uri:''},
      {title:'Dune', year:1984, uri:''},
      {title:'Dune', year:2021, uri:''},
    ],
    filename:'watched.csv', duplicates:2, skipped:3,
  })
})

test('a custom list skips metadata and never imports descriptions or unrelated URLs', async () => {
  const list = [
    'Letterboxd list export v7',
    'Date,Name,Tags,URL,Description',
    '2025-01-01,My Picks,,,"Private list\nwith two lines"',
    '',
    'Position,Name,Year,URL,Description',
    '1,Amélie,2001,https://letterboxd.com/film/amelie/,"hello, world"',
    '2,Some Film,2020,https://example.com/film/invalid/,',
  ].join('\n')
  assert.deepEqual((await readLetterboxd(file(list, 'my-list.csv'))).films, [
    {title:'Amélie', year:2001, uri:'https://letterboxd.com/film/amelie/'},
    {title:'Some Film', year:2020, uri:''},
  ])
})

test('ZIP prefers watched and ignores unrelated files, lists and unsafe paths', async () => {
  const input = archive({
    'ratings.csv':ratings, 'diary.csv':diary, 'profile.csv':'private',
    'lists/watched.csv':ratings, '../watched.csv':ratings, 'archive/watched.csv':watched,
  })
  assert.deepEqual(await readLetterboxd(input), await readLetterboxd(file(watched)))
})

test('ZIP falls back to ratings then diary, ignores stars, collapses rewatches and discards diary links', async () => {
  const input = archive({'diary.csv':diary, 'ratings.csv':ratings})
  const result = await readLetterboxd(input)
  assert.deepEqual(result, await readLetterboxd(file(ratings.replace('3.5','1.0'), 'ratings.csv')))
  const log = await readLetterboxd(archive({'diary.csv':diary}))
  assert.equal(log.duplicates, 1)
  assert.deepEqual(log.films, [{title:'Heat', year:1995, uri:''}])
})

test('streams a multi-chunk ZIP without mixing in neighbors', async () => {
  const rows = Array.from({length:3000}, (_, i) => '2025-01-01,Entry ' + i + ',2000,').join('\n')
  const input = archive({'a.csv':rows,'watched.csv':watched + '\n' + rows,'b.csv':rows})
  assert.equal((await readLetterboxd(input)).films.length, 3001)
})

test('rejects unsupported inputs, broken archives, malformed CSV and missing history', async () => {
  await assert.rejects(readLetterboxd(file('bad', 'data.txt')), /CSV or ZIP/)
  await assert.rejects(readLetterboxd(file('bad', 'data.zip')), /ZIP/)
  await assert.rejects(readLetterboxd(archive({'../watched.csv':watched})), /No watched/)
  await assert.rejects(readLetterboxd(file('Name,Tags\nMe,A')), /Name and Year/)
  await assert.rejects(readLetterboxd(file('Name,Year\n')), /No valid films/)
  await assert.rejects(readLetterboxd(file('Name,Year\n"Film,2020')), /Malformed CSV/)
  await assert.rejects(readLetterboxd(new File([new Uint8Array([255])], 'watched.csv')), /UTF-8/)
})

test('limits CSV size, declared archive output and number of rows', async () => {
  const big = 'a'.repeat(4 * 1024 * 1024 + 1)
  await assert.rejects(readLetterboxd(file(big)), /4 MB/)
  await assert.rejects(readLetterboxd(archive({'watched.csv':big})), /4 MB/)
  await assert.rejects(readLetterboxd(file('Name,Year\n' + 'Film,2001\n'.repeat(20001))), /20,000/)
})
