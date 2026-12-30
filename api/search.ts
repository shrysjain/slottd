import { createCatalog } from '../server/catalog.ts'

// Vercel runs this file at /api/search. Vite serves the same code locally.
export default { fetch: createCatalog(process.env) }
