const { teams, esc, logo, team, client, pct, formatDate, setTeamLogos } = window.FBBL;

function renderHomeTeams() {
  const root = document.querySelector("#home-teams");
  if (!root) return;
  root.innerHTML = teams.map(item => `<article class="team-card" style="--team-color:${window.FBBL.color(item.name)}"><img src="${logo(item.name)}" alt="${esc(item.name)} logo" /><div class="team-card-info"><h3>${esc(item.name)}</h3><p>Roster and record pending</p><a href="team.html?team=${encodeURIComponent(item.name)}">TEAM PROFILE →</a></div></article>`).join("");
}

function teamMark(name, size = "") {
  const item = team(name);
  return item ? `<img class="team-cell-logo ${size}" src="${logo(item.name)}" alt="${esc(item.name)} logo" />` : "";
}

function renderStandings(rows) {
  const body = document.querySelector("#standings-body");
  if (!body) return;
  if (!rows?.length) {
    body.innerHTML = '<tr><td colspan="6" class="table-empty">Standings appear after teams and results are entered.</td></tr>';
    return;
  }
  const hasResults = rows.some(row => Number(row.wins || 0) + Number(row.losses || 0) > 0);
  const ordered = rows.slice().sort((a, b) => {
    if (!hasResults) return teams.findIndex(t => t.name === a.name) - teams.findIndex(t => t.name === b.name);
    const aPct = Number(a.wins || 0) / Math.max(1, Number(a.wins || 0) + Number(a.losses || 0));
    const bPct = Number(b.wins || 0) / Math.max(1, Number(b.wins || 0) + Number(b.losses || 0));
    return bPct - aPct || Number(b.wins || 0) - Number(a.wins || 0) || Number(a.rank ?? 99) - Number(b.rank ?? 99);
  });
  body.innerHTML = ordered.map((row, index) => `<tr><td>${hasResults ? index + 1 : "—"}</td><td><span class="team-cell">${teamMark(row.name)}${esc(row.name)}</span></td><td>${Number(row.wins || 0)}</td><td>${Number(row.losses || 0)}</td><td>${pct(row.wins, row.losses)}</td><td>${esc(row.streak || "—")}</td></tr>`).join("");
}

function renderScores(games) {
  const root = document.querySelector("#latest-scores");
  if (!root) return;
  if (!games?.length) {
    root.innerHTML = '<div class="empty-panel"><span class="empty-mark">—</span><h3>No completed games yet</h3><p>Final scores will show here after they are entered.</p></div>';
    return;
  }
  root.innerHTML = games.map(game => `<article class="score-card"><div class="score-card-head"><span>${esc(game.series || "FBBL")}</span><span class="status-pill ${esc(game.status)}">${esc(game.status)}</span></div><div class="score-team-line">${teamMark(game.home_team)}<b>${esc(game.home_team)}</b><strong>${game.home_score ?? "—"}</strong></div><div class="score-team-line">${teamMark(game.away_team)}<b>${esc(game.away_team)}</b><strong>${game.away_score ?? "—"}</strong></div><div class="score-card-foot">${esc(formatDate(game.game_date))}</div></article>`).join("");
}

function renderUpcoming(games) {
  const root = document.querySelector("#upcoming-games");
  if (!root) return;
  if (!games?.length) {
    root.innerHTML = '<div class="empty-panel empty-compact"><h3>Schedule coming soon</h3><p>Upcoming games will appear here when the league schedule is published.</p></div>';
    return;
  }
  root.innerHTML = games.map(game => `<article class="upcoming-game"><div class="upcoming-date"><b>${game.game_date ? new Date(game.game_date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "ARRANGED"}</b><span>${game.game_date ? new Date(game.game_date).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "ON YOUR TIME"}</span></div><div class="upcoming-matchup"><div>${teamMark(game.away_team)}<b>${esc(game.away_team)}</b></div><span>AT</span><div>${teamMark(game.home_team)}<b>${esc(game.home_team)}</b></div></div><div class="upcoming-series">${esc(game.series || "FBBL")}</div></article>`).join("");
}

function renderNews(articles) {
  if (!articles?.length) return;
  const root = document.querySelector("#home-news");
  if (!root) return;
  const first = articles[0];
  const image = first.image_url ? `style="background-image:linear-gradient(0deg,#07101ce0,transparent 70%),url('${esc(first.image_url)}')"` : "";
  root.innerHTML = `<article class="feature-story"><div class="story-art" ${image}>${first.image_url ? "" : '<img src="assets/fbbl-hero.svg" alt="FBBL stadium under the lights" />'}<span class="story-tag">${esc(first.category || "FBBL NEWS")}</span></div><div class="story-body"><p class="story-meta">${esc(first.category || "LEAGUE NEWS")} <span>·</span> ${first.published_at ? new Date(first.published_at).toLocaleDateString() : "FBBL"}</p><h3>${esc(first.title)}</h3><p>${esc(first.excerpt || "Official FBBL league update.")}</p><a class="text-link" href="news.html">Read the latest <span>→</span></a></div></article><div class="story-list">${articles.slice(1, 4).map((article, index) => `<article class="story-small"><div class="story-number">${String(index + 1).padStart(2, "0")}</div><div><p class="story-meta">${esc(article.category || "LEAGUE NEWS")}</p><h3>${esc(article.title)}</h3><a href="news.html">Read update →</a></div></article>`).join("")}<div class="news-empty-note">League news · official updates from FBBL</div></div>`;
}

async function loadHomeData() {
  renderHomeTeams();
  const db = client();
  if (!db) { renderUpcoming(F.schedule.slice(0, 4)); return; }
  const results = await Promise.allSettled([
    db.from("teams").select("name,wins,losses,streak,rank,color,logo_url").order("rank"),
    db.from("games").select("home_team,away_team,game_date,series,game_number,status,home_score,away_score").in("status", ["final", "live"]).order("game_date", { ascending: false }).limit(3),
    db.from("games").select("home_team,away_team,game_date,series,series_number,game_number,status").eq("status", "upcoming").order("series_number").order("game_number").limit(4),
    db.from("news").select("title,category,excerpt,image_url,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(4)
  ]);
  const [teamResult, scoreResult, upcomingResult, newsResult] = results;
  if (teamResult.status === "fulfilled" && !teamResult.value.error) { setTeamLogos(teamResult.value.data); renderHomeTeams(); renderStandings(teamResult.value.data); }
  if (scoreResult.status === "fulfilled" && !scoreResult.value.error) renderScores(scoreResult.value.data);
  if (upcomingResult.status === "fulfilled" && !upcomingResult.value.error) renderUpcoming(upcomingResult.value.data);
  if (newsResult.status === "fulfilled" && !newsResult.value.error) renderNews(newsResult.value.data);
}

loadHomeData();
