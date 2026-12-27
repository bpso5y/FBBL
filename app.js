// Public Supabase project URL and publishable key may be placed here for read-only league data.
// Never put a service role key or Discord bot token in this file.
const SUPABASE_URL = "";
const SUPABASE_PUBLISHABLE_KEY = "";

async function loadLeagueData() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !window.supabase) return;
  try {
    const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const [{ data: teams, error: teamError }, { data: games, error: gameError }] = await Promise.all([
      db.from("teams").select("name,wins,losses,streak,color,rank").order("rank"),
      db.from("games").select("home_team,away_team,game_date,series,game_number,status").gte("game_date", new Date().toISOString()).order("game_date").limit(2)
    ]);
    if (teamError || gameError) throw teamError || gameError;
    if (teams?.length) renderStandings(teams);
    if (games?.length) renderGames(games);
    document.querySelector("#data-note").textContent = "Live league data · updated from the FBBL database";
  } catch (error) {
    console.warn("Could not load FBBL data:", error.message);
  }
}

function renderStandings(teams) {
  document.querySelector("#standings-body").innerHTML = teams.map((team, index) => {
    const wins = Number(team.wins || 0), losses = Number(team.losses || 0);
    const initials = teamInitials(team.name);
    return `<div class="standing-row"><span class="rank">${team.rank || index + 1}</span><span class="team-name">${teamBadgeMarkup(team.name, initials)} ${escapeHtml(team.name)}</span><b>${wins}–${losses}</b></div>`;
  }).join("");
}

function renderGames(games) {
  document.querySelector("#games-list").innerHTML = games.map((game, index) => {
    const date = game.game_date ? new Date(game.game_date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "DATE TO BE ANNOUNCED";
    const home = game.home_team || "Home team", away = game.away_team || "Away team";
    return `<article class="game-card"><div class="game-meta"><span>GAME ${String(game.game_number || index + 1).padStart(2, "0")}</span><span>${escapeHtml(date.toUpperCase())}</span></div><div class="matchup"><div class="match-team">${teamBadgeMarkup(home, teamInitials(home))}<strong>${escapeHtml(home)}</strong></div><span class="versus">VS</span><div class="match-team">${teamBadgeMarkup(away, teamInitials(away))}<strong>${escapeHtml(away)}</strong></div></div><div class="game-footer"><span>${escapeHtml(game.series || "OPENING SERIES")}</span><span class="upcoming"><i></i> ${escapeHtml((game.status || "UPCOMING").toUpperCase())}</span></div></article>`;
  }).join("");
}

function teamInitials(name) {
  return ({ Cardinals: "C", Yankees: "NY", "Red Sox": "B", Dodgers: "LA" })[name] || name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
}

function teamColor(name, color) {
  const colors = { Cardinals: "#c41e3a", Yankees: "#173e7a", "Red Sox": "#bd3039", Dodgers: "#005a9c" };
  return safeColor(color || colors[name]);
}

function teamBadgeMarkup(name, initials) {
  const logos = { Cardinals: "team-cardinals.png", Yankees: "team-yankees.png", "Red Sox": "team-red-sox.png", Dodgers: "team-dodgers.png" };
  const logo = logos[name];
  return logo ? `<img class="team-badge-img" src="assets/${logo}" alt="" />` : `<i class="team-badge" style="background:${teamColor(name)}">${escapeHtml(initials)}</i>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function safeColor(value) { return /^#[\da-f]{6}$/i.test(value || "") ? value : "#376da7"; }

loadLeagueData();
