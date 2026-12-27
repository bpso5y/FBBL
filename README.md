# FBBL — Fortnite Baller Baseball League

FBBL is a responsive league website with a public dashboard, team and player pages, schedule, scores, standings, stats, news, awards, and a Supabase-backed administrator dashboard.

## Website

The site is static HTML, CSS, and JavaScript and deploys from the repository root on Vercel. The four confirmed clubs are Cardinals, Yankees, Red Sox, and Dodgers. The 20-game, 10-series rotation supplied by the league is included in the site and the database seed. There are no fixed game dates; teams arrange their own playing time. Season 1 rosters, PMs, and overall ratings are seeded in Supabase. Award categories, six stat-leader boards, and a league history page are included.

## Connect Supabase

1. Create a Supabase project.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it. This creates the league tables, applies public-read/admin-write policies, seeds the four teams and the 20 scheduled games, and updates team wins and losses when a game is marked final.
3. In Supabase **Project Settings → API**, copy the Project URL and publishable key. Put them in `config.js` as `supabaseUrl` and `supabasePublishableKey`. The publishable key is meant for the browser; never use a secret/service-role key in this file.
4. Create the admin account in **Authentication → Users**. Copy that user's UUID and run `insert into public.admins (user_id) values ('USER-UUID');` in SQL Editor. Only users listed in `public.admins` can write through the dashboard.
5. Visit `/admin.html` and sign in. Admin edits to teams, rosters, player stats, scores, schedule, news, awards, and uploaded images appear on the public pages.

Before step 3, the site still shows the supplied four teams and schedule with clear empty states for scores, players, standings results, news, and awards.

## Discord bot

The bot is a separate Python `discord.py` service in `bot/`. It connects to the same Supabase PostgreSQL data as the site. Read `bot/README.md` for setup and commands. The bot needs a Discord token and a Supabase server-side secret key in private environment variables. Never add those secrets to the public website config or commit them. Host the bot on an always-on Python service; Vercel serves the website but does not keep this bot running continuously.

## Deploy

Push changes to GitHub `main`. The connected Vercel project deploys the site automatically. If it is not connected, import the FBBL GitHub repository in Vercel and deploy the repository root.

