# Accounts and sync

Slottd works without an account. With a Supabase project connected, people can sign in by email and keep Movies, Shows and Music on every device.

## Connect a project

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Open **SQL Editor**, paste [the migration](../supabase/migrations/20261230000000_shelves.sql) and run it once.
3. Open **Authentication > URL Configuration**. Set the Site URL to `http://127.0.0.1:5173/` and add `http://127.0.0.1:5173/**` to Redirect URLs. Do the same for your real address when you [publish](DEPLOY.md).
4. Copy `.env.example` to `.env.local`. Fill in the project URL and the key that starts with `sb_publishable_`, both under **Settings > API Keys** or **Connect**. Never use a secret key here, and never give a private value a name starting with `VITE_`, since those are published with the site.
5. Restart `npm run dev`. An account button appears in the header.

Open the sign-in email in the same browser that asked for it. Supabase's default link only works there.

## Before inviting anyone

Supabase's built-in email [only reaches members of your Supabase team, at two messages an hour](https://supabase.com/docs/guides/auth/auth-smtp). That is enough to try it yourself. For real users:

1. Add an email provider under **Authentication > Emails > SMTP Settings**. The templates can only be edited after this.
   Slottd uses Resend for `slottd.shrysjain.me`, with a key that can only send from that address.
2. Paste [the email design](../supabase/templates/sign-in.html) into both the **Magic link or OTP** and **Confirm sign up** templates, with the subject `Sign in to Slottd`. Supabase does not read this file, so paste it again after changing it. Keep its link exactly as written, since that is what makes it work on any device:

   ```
   {{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email
   ```

## How sync behaves

- Each tab is saved with a revision number. The database refuses a save based on an older revision, so a device never overwrites changes it has not seen.
- Changes made on one device only, or a new order on one and bookmarks on the other, combine without asking.
- If both devices changed the order, Slottd asks which to keep. Titles found only in the other list go to Unranked.
- A comparison in progress is never interrupted. That tab syncs when it ends.
- Changes save about a second and a half after an edit. Other devices check when they are opened or brought to the front.
- Signing out removes the lists from the browser and warns about anything unsent. If a session expires instead, unsent changes are kept for that person even if someone else signs in.
- Deleting the account removes the login and synced lists. The copy in the current browser stays.

## Where things live

[account.ts](../src/account.ts) handles sign-in and timing and is the only app file that calls Supabase. [sync.ts](../src/sync.ts) and [merge.ts](../src/merge.ts) decide what to save and have no network code, so another sign-in provider such as Clerk could replace the first file alone, with matching changes to the database rules.

Sync has been tested against a stand-in for the Supabase API and the database rules against plain PostgreSQL. Email sign-in and a first sync were confirmed on the live project on 30 December 2026. Syncing between two devices has not been tried there yet.
