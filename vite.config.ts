import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createCatalog } from './server/catalog.ts'

// Serve live search beside the site during development and preview.
function catalog(token?: string): Plugin {
  const handle = createCatalog({ TMDB_READ_TOKEN: token })
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next()
    const gone = new AbortController()
    res.on('close', () => { if (!res.writableEnded) gone.abort() })
    const headers = new Headers()
    const site = req.headers['sec-fetch-site']
    if (typeof site === 'string') headers.set('sec-fetch-site', site)
    handle(new Request('http://localhost' + req.url, { method: req.method, headers, signal: gone.signal }))
      .then(async response => {
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
      }).catch(next)
  }
  return {
    name: 'slottd-catalog',
    configureServer: server => { server.middlewares.use(middleware) },
    configurePreviewServer: server => { server.middlewares.use(middleware) },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), catalog(loadEnv(mode, process.cwd(), 'TMDB_').TMDB_READ_TOKEN)],
}))
