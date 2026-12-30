export interface Work {
  genres?: string[]
  id: string
  // The same title's live search ID, when it differs from `id`.
  ref?: string
  title: string
  year: number
  image: string
  creator: string
  source: string
}

// A search result also carries its original-language title, for import matching.
export type Found = Work & { original?: string }
export type SearchPage = { results: Found[]; more: boolean }
