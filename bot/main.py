"""FBBL Discord bot backed by the league's Supabase PostgreSQL database."""

import os
from typing import Optional
from urllib.parse import quote

import aiohttp
import discord
from discord import app_commands
from discord.ext import commands
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY", "")
DISCORD_TOKEN = os.getenv("DISCORD_TOKEN", "")
GUILD_ID = os.getenv("DISCORD_GUILD_ID", "")
ROLE_SYNC_ENABLED = os.getenv("FBBL_ROLE_SYNC", "").casefold() in {"1", "true", "yes", "on"}
LEAGUE_BLUE = 0x1478F2
TEAM_NAMES = ("Cardinals", "Yankees", "Red Sox", "Dodgers")
ROLE_TEAM_ALIASES = {
    "stlouiscardinals": "Cardinals", "cardinals": "Cardinals",
    "newyorkyankees": "Yankees", "yankees": "Yankees",
    "bostonredsox": "Red Sox", "redsox": "Red Sox",
    "losangelesdodgers": "Dodgers", "dodgers": "Dodgers",
}

PLAYER_SELECT = (
    "id,display_name,team_name,games_played,at_bats,hits,home_runs,rbi,runs,walks,"
    "batting_strikeouts,stolen_bases,batting_avg,on_base_pct,pitcher_wins,"
    "innings_pitched,earned_runs,era,pitcher_strikeouts,overall_rating"
)
BAT_TABLE = (
    ("AVG", "batting_avg"),
    ("Hits", "hits"),
    ("Home runs", "home_runs"),
    ("RBI", "rbi"),
    ("Runs", "runs"),
    ("Walks", "walks"),
    ("Batting SO", "batting_strikeouts"),
    ("Stolen bases", "stolen_bases"),
    ("OBP", "on_base_pct"),
)
PITCH_TABLE = (("Wins", "pitcher_wins"), ("IP", "innings_pitched"), ("ERA", "era"), ("Pitching K", "pitcher_strikeouts"))
COUNT_FIELDS = (
    "games_played", "at_bats", "hits", "home_runs", "rbi", "runs", "walks",
    "batting_strikeouts", "stolen_bases", "pitcher_wins", "earned_runs", "pitcher_strikeouts",
)


class LeagueStore:
    """Small PostgREST client; the secret key stays on the bot host."""

    def __init__(self) -> None:
        self.base_url = SUPABASE_URL
        self.key = SUPABASE_SECRET_KEY

    def ready(self) -> bool:
        return bool(self.base_url and self.key)

    async def request(self, method: str, table: str, *, params: Optional[dict] = None,
                      payload: Optional[dict] = None, prefer: Optional[str] = None):
        if not self.ready():
            raise RuntimeError("The bot host is missing SUPABASE_URL or SUPABASE_SECRET_KEY.")
        headers = {"apikey": self.key, "Authorization": f"Bearer {self.key}"}
        if payload is not None:
            headers["Content-Type"] = "application/json"
        if prefer:
            headers["Prefer"] = prefer
        timeout = aiohttp.ClientTimeout(total=15)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.request(method, f"{self.base_url}/rest/v1/{table}",
                                       params=params or {}, json=payload, headers=headers) as response:
                text = await response.text()
                if response.status >= 400:
                    raise RuntimeError(f"Supabase request failed ({response.status}): {text[:240]}")
                return await response.json() if text else []

    async def players(self):
        return await self.request("GET", "players", params={"select": PLAYER_SELECT, "order": "display_name.asc", "limit": "500"})

    async def player_by_id(self, player_id: str):
        rows = await self.request("GET", "players", params={"select": PLAYER_SELECT, "id": f"eq.{player_id}", "limit": "1"})
        return rows[0] if rows else None

    async def roster_players(self):
        return await self.request("GET", "players", params={
            "select": "id,display_name,team_name,discord_user_id", "limit": "500"
        })

    async def upsert_roster_member(self, discord_user_id: int, display_name: str, team_name: str):
        user_id = str(discord_user_id)
        payload = {"discord_user_id": user_id, "display_name": display_name, "team_name": team_name}
        players = await self.roster_players()
        linked = next((p for p in players if p.get("discord_user_id") == user_id), None)
        if linked:
            rows = await self.request("PATCH", "players", params={"id": f"eq.{linked['id']}"},
                                      payload=payload, prefer="return=representation")
        else:
            matches = [p for p in players if not p.get("discord_user_id")
                       and (p.get("display_name") or "").casefold() == display_name.casefold()
                       and (p.get("team_name") or "").casefold() == team_name.casefold()]
            if len(matches) == 1:
                rows = await self.request("PATCH", "players", params={"id": f"eq.{matches[0]['id']}"},
                                          payload=payload, prefer="return=representation")
            else:
                rows = await self.request("POST", "players", params={"on_conflict": "discord_user_id"},
                                          payload=payload, prefer="resolution=merge-duplicates,return=representation")
        return rows[0] if rows else None

    async def update_player(self, player_id: str, values: dict):
        rows = await self.request("PATCH", "players", params={"id": f"eq.{player_id}"},
                                  payload=values, prefer="return=representation")
        return rows[0] if rows else None

    async def teams(self):
        return await self.request("GET", "teams", params={"select": "name,wins,losses,rank", "order": "rank.asc,name.asc", "limit": "100"})

    async def upcoming_games(self, count: int):
        return await self.request("GET", "games", params={
            "select": "home_team,away_team,game_date,status,series,series_number,game_number",
            "status": "eq.upcoming", "order": "series_number.asc,game_number.asc", "limit": str(count),
        })


store = LeagueStore()
intents = discord.Intents.none()
intents.guilds = True
intents.members = ROLE_SYNC_ENABLED
bot = commands.Bot(command_prefix="!", intents=intents)


def calculate_rates(values: dict) -> dict:
    at_bats = int(values.get("at_bats") or 0)
    hits = int(values.get("hits") or 0)
    walks = int(values.get("walks") or 0)
    innings = float(values.get("innings_pitched") or 0)
    earned_runs = int(values.get("earned_runs") or 0)
    return {
        "batting_avg": round(hits / at_bats, 3) if at_bats else None,
        "on_base_pct": round((hits + walks) / (at_bats + walks), 3) if at_bats + walks else None,
        "era": round((earned_runs * 9) / innings, 2) if innings else None,
    }


async def autocomplete_player(interaction: discord.Interaction, current: str):
    try:
        rows = await store.players()
        needle = current.casefold()
        matches = [p for p in rows if needle in p["display_name"].casefold() or needle in (p.get("team_name") or "").casefold()]
        return [app_commands.Choice(name=f"{p['display_name']} · {p.get('team_name') or 'No team'}", value=p["id"])
                for p in matches[:25]]
    except Exception:
        return []


async def choose_player(player_ref: str):
    rows = await store.players()
    by_id = next((p for p in rows if str(p["id"]) == player_ref), None)
    if by_id:
        return by_id
    matches = [p for p in rows if p["display_name"].casefold() == player_ref.casefold()]
    return matches[0] if len(matches) == 1 else None


def fmt_rate(value, digits=3):
    return "—" if value is None else f"{float(value):.{digits}f}".removeprefix("0")


def player_embed(player: dict) -> discord.Embed:
    embed = discord.Embed(title=player["display_name"], color=LEAGUE_BLUE)
    embed.description = f"**{player.get('team_name') or 'Team TBA'}** · FBBL Season 1"
    batting = [
        f"GP **{player.get('games_played') or 0}**",
        f"AB **{player.get('at_bats') or 0}**",
        f"H **{player.get('hits') or 0}**",
        f"HR **{player.get('home_runs') or 0}**",
        f"RBI **{player.get('rbi') or 0}**",
        f"R **{player.get('runs') or 0}**",
        f"BB **{player.get('walks') or 0}**",
        f"SO **{player.get('batting_strikeouts') or 0}**",
        f"SB **{player.get('stolen_bases') or 0}**",
        f"AVG **{fmt_rate(player.get('batting_avg'))}**",
        f"OBP **{fmt_rate(player.get('on_base_pct'))}**",
    ]
    pitching = [
        f"W **{player.get('pitcher_wins') or 0}**",
        f"IP **{player.get('innings_pitched') or 0}**",
        f"ER **{player.get('earned_runs') or 0}**",
        f"ERA **{fmt_rate(player.get('era'), 2)}**",
        f"K **{player.get('pitcher_strikeouts') or 0}**",
    ]
    embed.add_field(name="Batting", value=" · ".join(batting), inline=False)
    embed.add_field(name="Pitching", value=" · ".join(pitching), inline=False)
    return embed


def top_rows(players: list, field: str, *, lower_is_better: bool = False, minimum_ip: float = 0):
    rows = [p for p in players if p.get(field) is not None]
    if field == "batting_avg":
        rows = [p for p in rows if (p.get("at_bats") or 0) > 0]
    if field == "on_base_pct":
        rows = [p for p in rows if (p.get("at_bats") or 0) + (p.get("walks") or 0) > 0]
    if field == "era" and minimum_ip:
        rows = [p for p in rows if float(p.get("innings_pitched") or 0) >= minimum_ip]
    return sorted(rows, key=lambda p: float(p.get(field) or 0), reverse=not lower_is_better)[:5]


def leaderboard_text(players: list, field: str) -> str:
    labels = dict(BAT_TABLE + PITCH_TABLE)
    rows = top_rows(players, field, lower_is_better=field == "era", minimum_ip=15 if field == "era" else 0)
    if not rows:
        return "No official stats entered yet."
    return "\n".join(
        f"**{index}. {p['display_name']}** · {p.get('team_name') or 'Team TBA'} — {p[field]} {labels.get(field, field)}"
        for index, p in enumerate(rows, 1)
    )


def require_manager(interaction: discord.Interaction) -> bool:
    return bool(interaction.guild and interaction.user.guild_permissions.manage_guild)


async def reject_unless_manager(interaction: discord.Interaction) -> bool:
    if require_manager(interaction):
        return True
    await interaction.response.send_message("Only league moderators with **Manage Server** can enter or edit stats.", ephemeral=True)
    return False


def team_for_member(member: discord.Member) -> Optional[str]:
    teams = {
        ROLE_TEAM_ALIASES[normalized]
        for role in member.roles
        if (normalized := "".join(character for character in role.name.casefold() if character.isalnum()))
        in ROLE_TEAM_ALIASES
    }
    return next(iter(teams)) if len(teams) == 1 else None


async def sync_roster_member(member: discord.Member) -> bool:
    team_name = team_for_member(member)
    if not team_name:
        return False
    row = await store.upsert_roster_member(member.id, member.display_name, team_name)
    if not row:
        raise RuntimeError(f"Roster sync did not save {member.display_name}.")
    return True


async def sync_guild_rosters() -> int:
    synced = 0
    for guild in bot.guilds:
        async for member in guild.fetch_members(limit=None):
            if team_for_member(member):
                await sync_roster_member(member)
                synced += 1
    return synced


commands_synced = False


@bot.event
async def on_member_join(member: discord.Member):
    try:
        await sync_roster_member(member)
    except Exception as exc:
        print(f"Roster sync failed for member {member.id}: {exc}")


@bot.event
async def on_member_update(before: discord.Member, after: discord.Member):
    try:
        await sync_roster_member(after)
    except Exception as exc:
        print(f"Roster sync failed for member {after.id}: {exc}")


@bot.event
async def on_ready():
    global commands_synced
    print(f"FBBL bot online as {bot.user}")
    if not commands_synced:
        if GUILD_ID:
            guild = discord.Object(id=int(GUILD_ID))
            bot.tree.copy_global_to(guild=guild)
            synced = await bot.tree.sync(guild=guild)
        else:
            synced = await bot.tree.sync()
        commands_synced = True
        print(f"Synced {len(synced)} FBBL slash commands.")
    if ROLE_SYNC_ENABLED:
        try:
            roster_count = await sync_guild_rosters()
            print(f"Synced {roster_count} members with FBBL team roles.")
        except Exception as exc:
            print(f"Initial team-role sync failed: {exc}")
    else:
        print("Team-role sync is disabled; enable FBBL_ROLE_SYNC after enabling Server Members Intent.")


@bot.tree.command(name="sync-rosters", description="Sync members with FBBL team roles to the website")
async def sync_rosters_command(interaction: discord.Interaction):
    if not await reject_unless_manager(interaction):
        return
    if not ROLE_SYNC_ENABLED:
        await interaction.response.send_message("Team-role sync is not enabled on the bot host yet.", ephemeral=True)
        return
    await interaction.response.defer(ephemeral=True)
    try:
        synced = await sync_guild_rosters()
        await interaction.followup.send(f"Synced **{synced}** players from FBBL team roles to the website.", ephemeral=True)
    except Exception as exc:
        await interaction.followup.send(f"Could not sync team roles: {exc}", ephemeral=True)


@bot.tree.command(name="fbbl", description="About the Fortnite Baller Baseball League")
async def fbbl(interaction: discord.Interaction):
    embed = discord.Embed(title="FBBL", description="Fortnite Baller Baseball League · Season 1", color=LEAGUE_BLUE)
    embed.add_field(name="League", value="Cardinals · Yankees · Red Sox · Dodgers", inline=False)
    embed.add_field(name="Commands", value="Try `/schedule`, `/standings`, `/stats`, and `/leaderboards`.", inline=False)
    await interaction.response.send_message(embed=embed)


@bot.tree.command(name="standings", description="Show current FBBL team records")
async def standings(interaction: discord.Interaction):
    try:
        rows = await store.teams()
        if not rows:
            rows = [{"name": team, "wins": 0, "losses": 0, "rank": i} for i, team in enumerate(TEAM_NAMES, 1)]
        content = "\n".join(f"**{i}. {r['name']}** — {r.get('wins', 0)}–{r.get('losses', 0)}" for i, r in enumerate(rows, 1))
        await interaction.response.send_message(embed=discord.Embed(title="FBBL Standings", description=content, color=LEAGUE_BLUE))
    except Exception as exc:
        await interaction.response.send_message(f"Could not load standings: {exc}", ephemeral=True)


@bot.tree.command(name="schedule", description="Show upcoming FBBL games")
@app_commands.describe(count="Number of games to show, up to 10")
async def schedule(interaction: discord.Interaction, count: app_commands.Range[int, 1, 10] = 5):
    try:
        games = await store.upcoming_games(count)
        if not games:
            await interaction.response.send_message("No upcoming games are posted yet.")
            return
        lines = []
        for game in games:
            series = game.get("series") or f"Series {game.get('series_number', '?')}"
            lines.append(f"**{series} · Game {game.get('game_number', '?')}** — {game['home_team']} vs. {game['away_team']}\nTeams arrange playing time.")
        await interaction.response.send_message(embed=discord.Embed(title="Upcoming FBBL Games", description="\n\n".join(lines), color=LEAGUE_BLUE))
    except Exception as exc:
        await interaction.response.send_message(f"Could not load the schedule: {exc}", ephemeral=True)


@bot.tree.command(name="addstats", description="Add one game’s stats to a player’s season totals")
@app_commands.describe(player="Choose a player", gp="Games played to add (defaults to 1)", ab="At bats", h="Hits", hr="Home runs", rbi="Runs batted in", r="Runs scored", bb="Walks", so="Batting strikeouts", sb="Stolen bases", w="Pitching wins", ip="Innings pitched", er="Earned runs", k="Pitching strikeouts")
@app_commands.autocomplete(player=autocomplete_player)
async def addstats(interaction: discord.Interaction, player: str, gp: int = 1, ab: int = 0, h: int = 0,
                   hr: int = 0, rbi: int = 0, r: int = 0, bb: int = 0, so: int = 0, sb: int = 0,
                   w: int = 0, ip: float = 0.0, er: int = 0, k: int = 0):
    if not await reject_unless_manager(interaction):
        return
    increments = {"games_played": gp, "at_bats": ab, "hits": h, "home_runs": hr, "rbi": r, "runs": r,
                  "walks": bb, "batting_strikeouts": so, "stolen_bases": sb, "pitcher_wins": w,
                  "innings_pitched": ip, "earned_runs": er, "pitcher_strikeouts": k}
    if any(float(value) < 0 for value in increments.values()) or h > ab:
        await interaction.response.send_message("Values must be zero or higher, and hits cannot exceed at bats.", ephemeral=True)
        return
    try:
        row = await choose_player(player)
        if not row:
            await interaction.response.send_message("Player not found. Choose a player from the autocomplete list.", ephemeral=True)
            return
        totals = {field: int(row.get(field) or 0) for field in COUNT_FIELDS}
        for field in COUNT_FIELDS:
            totals[field] += int(increments.get(field, 0))
        innings = round(float(row.get("innings_pitched") or 0) + ip, 1)
        totals.update({"innings_pitched": innings, **calculate_rates({**totals, "innings_pitched": innings})})
        updated = await store.update_player(row["id"], totals)
        if not updated:
            raise RuntimeError("Player stats were not saved.")
        await interaction.response.send_message(embed=player_embed(updated), ephemeral=True)
    except Exception as exc:
        await interaction.response.send_message(f"Could not add stats: {exc}", ephemeral=True)


@bot.tree.command(name="editstats", description="Replace a player’s season totals with corrected values")
@app_commands.describe(player="Choose a player", gp="Games played", ab="At bats", h="Hits", hr="Home runs", rbi="Runs batted in", r="Runs scored", bb="Walks", so="Batting strikeouts", sb="Stolen bases", w="Pitching wins", ip="Innings pitched", er="Earned runs", k="Pitching strikeouts")
@app_commands.autocomplete(player=autocomplete_player)
async def editstats(interaction: discord.Interaction, player: str, gp: Optional[int] = None, ab: Optional[int] = None,
                    h: Optional[int] = None, hr: Optional[int] = None, rbi: Optional[int] = None, r: Optional[int] = None,
                    bb: Optional[int] = None, so: Optional[int] = None, sb: Optional[int] = None,
                    w: Optional[int] = None, ip: Optional[float] = None, er: Optional[int] = None, k: Optional[int] = None):
    if not await reject_unless_manager(interaction):
        return
    inputs = {"games_played": gp, "at_bats": ab, "hits": h, "home_runs": hr, "rbi": rbi, "runs": r,
              "walks": bb, "batting_strikeouts": so, "stolen_bases": sb, "pitcher_wins": w,
              "innings_pitched": ip, "earned_runs": er, "pitcher_strikeouts": k}
    values = {key: value for key, value in inputs.items() if value is not None}
    if not values:
        await interaction.response.send_message("Enter at least one stat to change.", ephemeral=True)
        return
    if any(float(value) < 0 for value in values.values()):
        await interaction.response.send_message("Values must be zero or higher, and hits cannot exceed at bats.", ephemeral=True)
        return
    try:
        row = await choose_player(player)
        if not row:
            await interaction.response.send_message("Player not found. Choose a player from the autocomplete list.", ephemeral=True)
            return
        combined = {**row, **values}
        if int(combined.get("hits") or 0) > int(combined.get("at_bats") or 0):
            await interaction.response.send_message("Hits cannot exceed at bats.", ephemeral=True)
            return
        values.update(calculate_rates(combined))
        updated = await store.update_player(row["id"], values)
        if not updated:
            raise RuntimeError("Player stats were not saved.")
        await interaction.response.send_message(embed=player_embed(updated), ephemeral=True)
    except Exception as exc:
        await interaction.response.send_message(f"Could not edit stats: {exc}", ephemeral=True)


@bot.tree.command(name="stats", description="Show a player’s FBBL batting and pitching stats")
@app_commands.autocomplete(player=autocomplete_player)
async def stats(interaction: discord.Interaction, player: str):
    try:
        row = await choose_player(player)
        if not row:
            await interaction.response.send_message("Player not found. Choose a player from the autocomplete list.", ephemeral=True)
            return
        await interaction.response.send_message(embed=player_embed(row))
    except Exception as exc:
        await interaction.response.send_message(f"Could not load stats: {exc}", ephemeral=True)


@bot.tree.command(name="leaderboards", description="Show the leading FBBL batters")
async def leaderboards(interaction: discord.Interaction):
    try:
        players = await store.players()
        embed = discord.Embed(title="FBBL Batting Leaders", color=LEAGUE_BLUE)
        for label, field in (("Batting Average", "batting_avg"), ("Home Runs", "home_runs"), ("RBI", "rbi")):
            embed.add_field(name=label, value=leaderboard_text(players, field), inline=False)
        await interaction.response.send_message(embed=embed)
    except Exception as exc:
        await interaction.response.send_message(f"Could not load leaders: {exc}", ephemeral=True)


@bot.tree.command(name="batting-leaders", description="Show a batting leaderboard")
@app_commands.choices(stat=[app_commands.Choice(name=label, value=field) for label, field in BAT_TABLE])
async def batting_leaders(interaction: discord.Interaction, stat: app_commands.Choice[str]):
    try:
        players = await store.players()
        await interaction.response.send_message(embed=discord.Embed(
            title=f"FBBL {stat.name} Leaders", description=leaderboard_text(players, stat.value), color=LEAGUE_BLUE))
    except Exception as exc:
        await interaction.response.send_message(f"Could not load batting leaders: {exc}", ephemeral=True)


@bot.tree.command(name="pitching-leaders", description="Show a pitching leaderboard; ERA requires 15 IP")
@app_commands.choices(stat=[app_commands.Choice(name=label, value=field) for label, field in PITCH_TABLE])
async def pitching_leaders(interaction: discord.Interaction, stat: app_commands.Choice[str]):
    try:
        players = await store.players()
        await interaction.response.send_message(embed=discord.Embed(
            title=f"FBBL {stat.name} Leaders", description=leaderboard_text(players, stat.value), color=LEAGUE_BLUE))
    except Exception as exc:
        await interaction.response.send_message(f"Could not load pitching leaders: {exc}", ephemeral=True)


@bot.tree.command(name="team-stats", description="Show combined season stats for an FBBL team")
@app_commands.choices(team=[app_commands.Choice(name=name, value=name) for name in TEAM_NAMES])
async def team_stats(interaction: discord.Interaction, team: app_commands.Choice[str]):
    try:
        players = [p for p in await store.players() if p.get("team_name") == team.value]
        totals = {field: sum(float(p.get(field) or 0) for p in players) for field in
                  ("games_played", "at_bats", "hits", "home_runs", "rbi", "runs", "walks", "batting_strikeouts", "stolen_bases", "pitcher_wins", "innings_pitched", "earned_runs", "pitcher_strikeouts")}
        totals.update(calculate_rates(totals))
        embed = discord.Embed(title=f"{team.value} · Team Stats", color=LEAGUE_BLUE)
        embed.description = (f"**Batting** · GP {int(totals['games_played'])} · AB {int(totals['at_bats'])} · H {int(totals['hits'])} · HR {int(totals['home_runs'])} · RBI {int(totals['rbi'])} · R {int(totals['runs'])} · BB {int(totals['walks'])} · SO {int(totals['batting_strikeouts'])} · SB {int(totals['stolen_bases'])}\n"
                             f"AVG {fmt_rate(totals['batting_avg'])} · OBP {fmt_rate(totals['on_base_pct'])}\n\n"
                             f"**Pitching** · W {int(totals['pitcher_wins'])} · IP {totals['innings_pitched']:g} · ER {int(totals['earned_runs'])} · ERA {fmt_rate(totals['era'], 2)} · K {int(totals['pitcher_strikeouts'])}")
        await interaction.response.send_message(embed=embed)
    except Exception as exc:
        await interaction.response.send_message(f"Could not load team stats: {exc}", ephemeral=True)


async def main():
    if not DISCORD_TOKEN:
        raise RuntimeError("Set DISCORD_TOKEN in the bot host's environment variables.")
    if not store.ready():
        raise RuntimeError("Set SUPABASE_URL and SUPABASE_SECRET_KEY in the bot host's environment variables.")
    await bot.start(DISCORD_TOKEN)


if __name__ == "__main__":
    import asyncio
    asyncio.run(main())

