// Public Supabase project URL and anon key may be placed here for read-only league data.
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
    const pct = wins + losses ? (wins / (wins + losses)).toFixed(3).replace(/^0/, "") : ".000";
    const initials = team.name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
    return `<tr><td class="rank">${String(team.rank || index + 1).padStart(2, "0")}</td><td><span class="team-icon" style="background:${safeColor(team.color)}">${escapeHtml(initials)}</span> ${escapeHtml(team.name)}</td><td>${wins}</td><td>${losses}</td><td>${pct}</td><td>—</td><td class="streak">${escapeHtml(team.streak || "—")}</td></tr>`;
  }).join("");
}

function renderGames(games) {
  document.querySelector("#games-list").innerHTML = games.map((game, index) => {
    const date = game.game_date ? new Date(game.game_date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "DATE TO BE ANNOUNCED";
    return `<article class="game-card ${index ? "featured-game" : ""}"><div class="game-meta"><span>${escapeHtml(game.series || "UPCOMING GAME")}</span><span>GAME ${String(game.game_number || index + 1).padStart(2, "0")}</span></div><div class="matchup"><div class="match-team"><span class="team-icon icon-orange">${escapeHtml((game.home_team || "H")[0])}</span><span>${escapeHtml(game.home_team || "Home team")}</span></div><div class="versus">VS</div><div class="match-team"><span class="team-icon icon-blue">${escapeHtml((game.away_team || "A")[0])}</span><span>${escapeHtml(game.away_team || "Away team")}</span></div></div><div class="game-footer"><span>${escapeHtml(date.toUpperCase())}</span><span class="game-live"><i></i> ${escapeHtml((game.status || "UPCOMING").toUpperCase())}</span></div></article>`;
  }).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function safeColor(value) { return /^#[\da-f]{6}$/i.test(value || "") ? value : "#66715f"; }

loadLeagueData();
