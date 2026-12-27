# FBBL — Fortnite Baseball League

A static league website for Vercel, a Supabase database for standings and games, and a Discord bot with `/standings`, `/schedule`, and `/fbbl` commands.

## Website

The site is plain HTML, CSS, and JavaScript. Import this repository into Vercel and deploy from the repository root. It shows starter teams and upcoming matchups until Supabase is connected.

To connect the website, create a Supabase project, run [`supabase/schema.sql`](supabase/schema.sql) in its SQL Editor, then set `SUPABASE_URL` and the project's **publishable** key in the first lines of `app.js`. The browser key is public and only gets the read access allowed by the database policies; never use the secret key there. The sample database currently exposes read-only team and game data.

## Discord bot

The bot runs as a separate Node.js process. In `bot/`, copy `.env.example` to `.env` and fill in the Discord bot token and application ID. The server ID is optional: adding `DISCORD_GUILD_ID` registers commands in one server for faster testing; leaving it blank registers commands globally, which can take longer to appear. Supabase URL and **secret** key are optional until the database is ready; without them, commands show the four starter teams and two opening matchups. Keep `.env` private. Create a Discord application and bot in the Discord Developer Portal, then invite it to your server with the `bot` and `applications.commands` scopes.

From the `bot/` folder:

```sh
npm install
npm run register
npm start
```

The Supabase secret key is only used by the bot process and must never be added to the website or committed to GitHub. Keep the bot on an always-on Node host; Vercel hosts the static website.

## Customize

Replace the sample team names and Discord invite link in `index.html`, then add actual team and game data in Supabase. The Discord invite URL is currently a placeholder.
