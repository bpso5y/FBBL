# FBBL Discord bot

Python bot built with `discord.py`. It reads and updates the same Supabase PostgreSQL `players`, `teams`, and `games` tables used by the website.

## Local setup

1. Install Python 3.10 or newer.
2. In this folder, create `.env` from `.env.example`.
3. Fill in `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `SUPABASE_URL`, and the Supabase server-side secret/service-role key as `SUPABASE_SECRET_KEY`. Do not use the website's public publishable key for writes. Keep `.env` private; never commit it or paste secrets in chat.
4. Install packages with `python -m pip install -r requirements.txt`.
5. Register slash commands once with `python register_commands.py`.
6. Run the bot with `python main.py`.

`DISCORD_GUILD_ID` should be the FBBL server ID for fast command updates. The Discord application needs the `bot` and `applications.commands` OAuth scopes and permission to send messages and embeds.

## Commands

- `/fbbl`, `/schedule`, `/standings`
- `/addstats` adds one game's line to season totals; `/editstats` replaces any supplied totals. Both require **Manage Server**.
- `/stats`, `/leaderboards`, `/team-stats`, `/batting-leaders`, `/pitching-leaders`

Batting SO and pitcher K are stored separately. AVG is H / AB. OBP is (H + BB) / (AB + BB). ERA is (ER × 9) / IP. ERA leaders require at least 15 IP. IP is stored as a decimal value; enter 3.0 for three innings or 3.2 for 3.2 innings in this league's numeric format.

The bot can sync members with the `stlouiscardinals`, `newyorkyankees`, `bostonredsox`, and `losangelesdodgers` roles (or the short role names `cardinals`, `yankees`, `redsox`, and `dodgers`) into the website's player table. Enable **Server Members Intent** in the Discord Developer Portal and set `FBBL_ROLE_SYNC=true` in the Railway service variables. The bot starts without the privileged intent until that variable is enabled. The sync runs when the bot starts, when a member joins or changes roles, and through the manager-only `/sync-rosters` command. The first sync links existing players when their Discord display name and team match; otherwise it creates a roster entry.

The bot uses Supabase's REST interface to the PostgreSQL database. Its secret key is needed only by the bot process and must never be added to the public website's `config.js`.

