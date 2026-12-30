// Draws the link preview image and the phone home screen icon into public/.
// Run after changing the design: node scripts/share_card.mjs
import { chromium } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'

const file = path => readFileSync(new URL('../' + path, import.meta.url))
const font = name => `url(data:font/woff2;base64,${file(`node_modules/@fontsource-variable/${name}`).toString('base64')})`
const mark = file('public/mark.svg').toString()
const row = (rank, title, tone, extra = '') =>
  `<div class="row ${extra}"><b>${rank}</b><i style="background:${tone}"></i><span>${title}</span></div>`

const base = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Manrope;src:${font('manrope/files/manrope-latin-wght-normal.woff2')};font-weight:200 800}
*{box-sizing:border-box;margin:0}
body{background:#101113;color:#f5f5f6;font-family:Manrope;overflow:hidden}
svg{display:block}`

const card = `${base}
body{width:1200px;height:630px;display:grid;grid-template-columns:600px 1fr;align-items:center;padding-left:72px;gap:36px}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:58px;letter-spacing:-.075em;line-height:1}
.brand svg{width:60px;height:60px;margin-top:9px}
h1{font-size:82px;line-height:1.04;letter-spacing:-.05em;word-spacing:.07em;font-weight:800;margin-top:44px}
em{font-style:normal;color:#ffda57}
p{font-size:31px;font-weight:600;letter-spacing:-.02em;color:#a3a5ae;margin-top:30px}
.list{display:grid;gap:16px;margin-right:-40px}
.row{height:104px;display:flex;align-items:center;gap:22px;padding:0 24px;border-radius:20px;background:#1a1b1f;border:2px solid #2b2c31;font-size:33px;font-weight:750;letter-spacing:-.035em;word-spacing:.08em;white-space:nowrap}
.row b{width:36px;text-align:center;font-weight:800;font-size:38px;color:#a3a5ae}
.row i{width:48px;height:70px;border-radius:9px}
.new{margin-right:-60px;background:#ffda57;border-color:#ffda57;color:#171612;transform:translateX(-46px) rotate(-2.5deg);box-shadow:0 18px 44px #000b}
.new b{color:#171612}
</style>
<div><div class="brand">${mark}slottd</div>
<h1>Rank what<br>you love, <em>two<br>at a time.</em></h1><p>Movies, shows and albums</p></div>
<div class="list">${row(1, 'Spirited Away', 'linear-gradient(160deg,#6cc7c0,#2d6f86)')}
${row(2, 'Parasite', 'linear-gradient(160deg,#6f8f62,#25382e)')}
${row(3, 'Moonlight', 'linear-gradient(160deg,#7a5cff,#1f2f7a)', 'new')}
${row(4, 'La La Land', 'linear-gradient(160deg,#5a4bd6,#d868a4)')}
${row(5, 'Whiplash', 'linear-gradient(160deg,#c7543c,#4a1712)')}</div>`

const icon = `${base}
body{width:180px;height:180px;display:grid;place-items:center}svg{width:112px;height:112px}
</style>${mark}`

const browser = await chromium.launch({ channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined })
for (const [html, width, height, name] of [[card, 1200, 630, 'share.png'], [icon, 180, 180, 'icon-180.png']]) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: new URL('../public/' + name, import.meta.url).pathname })
}
await browser.close()
