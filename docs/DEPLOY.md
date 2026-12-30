# Publishing on Vercel

Pushing to `main` deploys the site once the GitHub repository is connected. [vercel.json](../vercel.json) sets the build, the search function and the security headers, so the detected settings can stay as they are.

## First deploy

1. In Vercel, choose **Add New > Project** and import the repository.
2. Under **Environment Variables**, add these from `.env.local`:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | Same as `.env.local` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Same as `.env.local` |
   | `TMDB_READ_TOKEN` | Same as `.env.local`. Mark it sensitive |
   | `CONTACT_URL` | The site's own address |

   Do not upload the whole file. `SUPABASE_DB_PASSWORD` is only for working on the database, and the site never needs it.
3. Deploy, then add the domain under **Settings > Domains**. Vercel shows the DNS record to create.
4. In Supabase, open **Authentication > URL Configuration**. Set the Site URL to the new address and add it to Redirect URLs, ending in `/**`. Repeat this whenever the domain changes, and update the addresses in [index.html](../index.html) so link previews keep working. Lists of people who are not signed in stay with the old address, so ask them to sign in or back up first.

Changing an environment variable takes effect on the next deploy.

## Search limits

- Each visitor can make 400 movie and show searches at once, then five a second, and 20 album searches, then one every two seconds. Imports wait and carry on when they reach the limit.
- Vercel may run several copies of the function, and each one counts alone. For a firm limit, add a rule under **Firewall** for paths starting with `/api/`, limited by IP address. 1,500 requests in 10 minutes leaves room for a large import.
- Vercel keeps each answer for a day and shares it between visitors.
- MusicBrainz allows one request a second per server address. One copy of the function keeps to that, but several copies would not, and Vercel shares its addresses with other sites. If album search is often unavailable, move it to a host with its own address. [api/search.ts](../api/search.ts) is the only Vercel-specific file.

Vercel's free plan is for noncommercial projects, like the free use of TMDB and MusicBrainz.
