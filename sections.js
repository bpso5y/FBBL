const F = window.FBBL;
const PUBLIC_PLAYER_FIELDS = "id,display_name,team_name,position,jersey_number,avatar_url,games_played,at_bats,hits,home_runs,rbi,runs,walks,batting_strikeouts,stolen_bases,batting_avg,on_base_pct,pitcher_wins,innings_pitched,earned_runs,era,pitcher_strikeouts";
const root = document.querySelector("#page-content");
const page = document.querySelector("main[data-page]")?.dataset.page;
const blank = (title, detail) => `<div class="empty-state"><span class="empty-mark">—</span><h2>${title}</h2><p>${detail}</p></div>`;
const intro = (eyebrow, title, detail = "") => `<div class="page-intro"><div><p class="eyebrow">${eyebrow}</p><h1 class="section-page-title">${title}</h1>${detail ? `<p>${detail}</p>` : ""}</div></div>`;
const mark = name => { const item = F.team(name); return item ? `<img src="${F.logo(item.name)}" alt="${F.esc(item.name)} logo" />` : ""; };
const playerMark = name => { const item = F.team(name); return item ? `<img class="player-team-mark" src="${F.logo(item.name)}" alt="${F.esc(item.name)} logo" />` : ""; };
const pct = (w, l) => F.pct(w, l);
const mergePlayers = rows => { const saved = new Map((rows || []).map(p => [`${String(p.team_name || "").toLowerCase()}::${String(p.display_name || "").toLowerCase()}`, p])); const fallback = F.players.map(p => saved.get(`${p.team_name.toLowerCase()}::${p.display_name.toLowerCase()}`) || p); const known = new Set(fallback.map(p => `${String(p.team_name || "").toLowerCase()}::${String(p.display_name || "").toLowerCase()}`)); return [...fallback, ...(rows || []).filter(p => !known.has(`${String(p.team_name || "").toLowerCase()}::${String(p.display_name || "").toLowerCase()}`))]; };
const gameLine = game => `<div class="game-line"><div class="game-line-date"><b>${F.esc(F.formatDate(game.game_date))}</b><small>${F.esc(game.series || "FBBL")}</small></div><div class="game-side">${mark(game.away_team)}<b>${F.esc(game.away_team)}</b><span>${game.away_score ?? "—"}</span></div><div class="game-vs">${game.status === "final" ? "FINAL" : game.status === "live" ? "LIVE" : "AT"}</div><div class="game-side">${mark(game.home_team)}<b>${F.esc(game.home_team)}</b><span>${game.home_score ?? "—"}</span></div><span class="status-pill ${F.esc(game.status || "upcoming")}">${F.esc(game.status || "upcoming")}</span></div>`;
const scheduleGameLine = game => `<div class="schedule-game"><span class="schedule-game-number">GAME ${F.esc(game.game_number || "—")}</span><div class="schedule-matchup"><span>${mark(game.away_team)}<b>${F.esc(game.away_team)}</b><small>${game.away_score ?? "—"}</small></span><i>AT</i><span>${mark(game.home_team)}<b>${F.esc(game.home_team)}</b><small>${game.home_score ?? "—"}</small></span></div><span class="status-pill ${F.esc(game.status || "upcoming")}">${F.esc(game.status || "upcoming")}</span></div>`;

function pageHeader(label, title, summary) { return intro(label, title, summary); }
function renderTeams(rows = []) {
  const byName = new Map(rows.map(row => [row.name, row]));
  return `<div class="directory-grid">${F.teams.map(team => {
    const row = byName.get(team.name);
    const record = row ? `${Number(row.wins || 0)}–${Number(row.losses || 0)} record` : "Record pending";
    const count = row?.roster_size ?? F.players.filter(p => p.team_name === team.name).length;
    return `<article class="directory-card" style="border-left:3px solid ${F.color(team.name)}"><img src="${F.logo(team.name)}" alt="${F.esc(team.name)} logo"/><div><h2>${F.esc(team.name)}</h2><p>${record} · ${count === "Roster pending" ? count : `${count} players`}</p><a class="text-link" href="team.html?team=${encodeURIComponent(team.name)}">Team profile →</a></div></article>`;
  }).join("")}</div>`;
}

async function renderSchedule(games, filtered = false) {
  root.innerHTML = `${pageHeader("THE FIXTURE", "SCHEDULE", "Each series is a two-game set. Teams arrange when they play; no dates or start times are fixed.")}<div class="toolbar"><label class="filter-label" for="schedule-team">TEAM</label><select class="select-field" id="schedule-team"><option value="">All teams</option>${F.teams.map(t => `<option>${F.esc(t.name)}</option>`).join("")}</select><label class="filter-label" for="schedule-series">SERIES</label><select class="select-field" id="schedule-series"><option value="">All series</option>${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">Series ${i + 1}</option>`).join("")}</select><label class="filter-label" for="schedule-status">STATUS</label><select class="select-field" id="schedule-status"><option value="">All games</option><option value="upcoming">Upcoming</option><option value="final">Final</option><option value="live">Live</option></select></div><div id="schedule-rows" class="schedule-list"></div>`;
  const teamInput = root.querySelector("#schedule-team"), seriesInput = root.querySelector("#schedule-series"), statusInput = root.querySelector("#schedule-status");
  const draw = () => {
    const selectedTeam = teamInput.value, selectedSeries = seriesInput.value, selectedStatus = statusInput.value;
    const visible = games.filter(g => (!selectedTeam || g.home_team === selectedTeam || g.away_team === selectedTeam) && (!selectedSeries || String(g.series_number) === selectedSeries) && (!selectedStatus || g.status === selectedStatus));
    const groups = new Map();
    visible.forEach(g => { const key = g.series_number || g.series || "Schedule"; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(g); });
    root.querySelector("#schedule-rows").innerHTML = visible.length ? [...groups.entries()].map(([key, rows]) => `<section class="series-block"><header><span class="eyebrow">${F.esc(rows[0].series || `Series ${key}`)}</span><span>${rows.length} of 2 games</span></header><div class="series-games">${rows.map(scheduleGameLine).join("")}</div></section>`).join("") : blank("No games match those filters", "Clear a filter to see the full league schedule.");
  };
  [teamInput, seriesInput, statusInput].forEach(el => el.addEventListener("input", draw));
  draw();
}

function renderStandings(rows = []) {
  const byName = new Map(rows.map(row => [row.name, row]));
  const records = [...byName.values()];
  const hasResults = records.some(row => Number(row.wins || 0) + Number(row.losses || 0) > 0);
  const sorted = F.teams.slice().sort((a, b) => {
    const left = byName.get(a.name), right = byName.get(b.name);
    if (!hasResults) return 0;
    const leftPct = Number(left?.wins || 0) / Math.max(1, Number(left?.wins || 0) + Number(left?.losses || 0));
    const rightPct = Number(right?.wins || 0) / Math.max(1, Number(right?.wins || 0) + Number(right?.losses || 0));
    return rightPct - leftPct || Number(right?.wins || 0) - Number(left?.wins || 0) || Number(left?.rank ?? 99) - Number(right?.rank ?? 99);
  });
  const leader = hasResults ? byName.get(sorted[0]?.name) : null;
  return `<div class="data-table-wrap"><table class="data-table standings-full"><thead><tr><th>RK</th><th>TEAM</th><th>W</th><th>L</th><th>PCT</th><th>GB</th><th>STREAK</th></tr></thead><tbody>${sorted.map((t, i) => { const row = byName.get(t.name); const gb = row && leader ? (((Number(leader.wins || 0) - Number(row.wins || 0)) + (Number(row.losses || 0) - Number(leader.losses || 0))) / 2).toFixed(1) : "—"; return `<tr><td>${hasResults ? i + 1 : "—"}</td><td><span class="team-cell">${mark(t.name)}${F.esc(t.name)}</span></td><td>${row ? Number(row.wins || 0) : "—"}</td><td>${row ? Number(row.losses || 0) : "—"}</td><td>${row ? pct(row.wins, row.losses) : "—"}</td><td>${gb}</td><td>${F.esc(row?.streak || "—")}</td></tr>`; }).join("")}</tbody></table></div>`;
}

async function renderPlayerDirectory(players = [], queryError = "") {
  root.innerHTML = `${pageHeader("THE ROSTER", "PLAYER DATABASE", "Search the official FBBL player directory and open a profile for verified stats.")}<div class="toolbar"><label class="filter-label" for="player-search">SEARCH</label><input class="field" id="player-search" type="search" placeholder="Player name"/><label class="filter-label" for="player-team">TEAM</label><select class="select-field" id="player-team"><option value="">All teams</option>${F.teams.map(t => `<option>${F.esc(t.name)}</option>`).join("")}</select></div><div id="player-results"></div>`;
  const search = root.querySelector("#player-search"), teamFilter = root.querySelector("#player-team");
  const draw = () => {
    const result = players.filter(p => p.display_name.toLowerCase().includes(search.value.toLowerCase()) && (!teamFilter.value || p.team_name === teamFilter.value));
    root.querySelector("#player-results").innerHTML = result.length ? `<div class="player-directory-grid">${result.map(p => `<a class="player-directory-card" href="player.html?id=${encodeURIComponent(p.id)}">${p.avatar_url ? `<div class="player-avatar"><img src="${F.esc(p.avatar_url)}" alt=""/></div>` : ""}<div class="player-directory-copy"><h2>${playerMark(p.team_name)}${F.esc(p.display_name)}</h2><p>${F.esc(p.team_name || "Team TBA")}</p><span>View profile →</span></div></a>`).join("")}</div>` : blank(queryError ? "Roster data could not load" : players.length ? "No players found" : "Roster announcements are pending", queryError ? F.esc(queryError) : players.length ? "Try a different search or team filter." : "No player profiles have been entered yet. Check back when team rosters are published.");
  };
  [search, teamFilter].forEach(el => el.addEventListener("input", draw)); draw();
}

const statFields = [["AVG", "batting_avg"], ["Hits", "hits"], ["Home runs", "home_runs"], ["RBIs", "rbi"], ["Runs", "runs"], ["Walks", "walks"], ["Batting SO", "batting_strikeouts"], ["Stolen bases", "stolen_bases"], ["OBP", "on_base_pct"], ["Pitcher wins", "pitcher_wins"], ["Innings pitched", "innings_pitched"], ["ERA", "era"], ["Pitching K", "pitcher_strikeouts"]];
function renderStatLeaderboards(players) {
  root.innerHTML = `${pageHeader("THE NUMBERS", "STATISTICS CENTER", "Season 1 leaderboards show the top three in each category. Official stats update as the league enters them.")}<div class="subnav stat-tabs">${statFields.map(([label, field], i) => `<a href="#${field}" data-stat="${field}" ${i === 0 ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</div><div class="toolbar"><label class="filter-label" for="leader-team">TEAM</label><select class="select-field" id="leader-team"><option value="">All teams</option>${F.teams.map(t => `<option>${F.esc(t.name)}</option>`).join("")}</select><button id="leader-sort" class="button button-ghost" type="button"></button></div><div id="leaderboard"></div>`;
  const tabs = [...root.querySelectorAll("[data-stat]")];
  const teamFilter = root.querySelector("#leader-team");
  let descending = true, activeField = statFields[0][1];
  const draw = field => {
    activeField = field;
    tabs.forEach(t => t.toggleAttribute("aria-current", t.dataset.stat === field));
    const label = statFields.find(row => row[1] === field)[0];
    const ranked = players.filter(p => p[field] !== null && p[field] !== undefined && p[field] !== "" && (field !== "batting_avg" || Number(p.at_bats || 0) > 0) && (field !== "on_base_pct" || Number(p.at_bats || 0) + Number(p.walks || 0) > 0) && (!teamFilter.value || p.team_name === teamFilter.value)).sort((a, b) => descending ? Number(field === "era" ? a[field] - b[field] : b[field] - a[field]) : Number(field === "era" ? b[field] - a[field] : a[field] - b[field]));
    const lowToHigh = field === "era" ? descending : !descending;
    root.querySelector("#leader-sort").textContent = `Sort: ${lowToHigh ? "lowest" : "highest"} first ${lowToHigh ? "↑" : "↓"}`;
    const topThree = ranked.slice(0, 3);
    root.querySelector("#leaderboard").innerHTML = `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>RK</th><th>PLAYER</th><th>TEAM</th><th>${F.esc(label.toUpperCase())}</th><th>PROFILE</th></tr></thead><tbody>${[0, 1, 2].map(i => { const p = topThree[i]; return `<tr><td>${i + 1}</td><td>${p ? F.esc(p.display_name) : "TBA"}</td><td>${p ? F.esc(p.team_name || "—") : "—"}</td><td>${p ? F.esc(p[field]) : "0"}</td><td>${p ? `<a class="text-link" href="player.html?id=${encodeURIComponent(p.id)}">Open →</a>` : "—"}</td></tr>`; }).join("")}</tbody></table></div>${field === "era" ? `<p class="schedule-hint">Lowest ERA first.</p>` : ""}`;
  };
  tabs.forEach(tab => tab.addEventListener("click", event => { event.preventDefault(); descending = true; draw(tab.dataset.stat); }));
  teamFilter.addEventListener("input", () => draw(activeField));
  root.querySelector("#leader-sort").addEventListener("click", () => { descending = !descending; draw(activeField); });
  draw(statFields[0][1]);
}

async function start() {
  if (!root) return;
  const db = F.client();
  if (db) {
    const logoRows = await db.from("teams").select("name,logo_url,color");
    if (!logoRows.error) F.setTeamLogos(logoRows.data);
  }
  if (page === "teams") {
    let rows = [];
    if (db) { const result = await db.from("teams").select("name,wins,losses,roster_size,logo_url,color"); if (!result.error) { rows = result.data || []; F.setTeamLogos(rows); } }
    root.innerHTML = `${pageHeader("THE CLUBS", "TEAM DIRECTORY", "The four FBBL teams. Rosters, records and club stats will fill in as the league posts them.")}${renderTeams(rows)}`;
  } else if (page === "team") {
    const name = new URLSearchParams(location.search).get("team") || "Cardinals";
    const item = F.team(name);
    if (!item) { root.innerHTML = `${pageHeader("TEAM PROFILE", "TEAM NOT FOUND")}<a class="text-link" href="teams.html">Back to teams →</a>`; return; }
    let teamRow = null, playerRows = [], gameRows = [];
    if (db) {
      const [teamResult, playersResult, gamesResult] = await Promise.all([
        db.from("teams").select("*").eq("name", item.name).maybeSingle(),
        db.from("players").select(PUBLIC_PLAYER_FIELDS).eq("team_name", item.name).order("display_name"),
        db.from("games").select("home_team,away_team,game_date,series,series_number,game_number,status,home_score,away_score").or(`home_team.eq.${item.name},away_team.eq.${item.name}`).order("series_number")
      ]);
      if (!teamResult.error) teamRow = teamResult.data;
      if (!playersResult.error) playerRows = playersResult.data || [];
      if (!gamesResult.error) gameRows = gamesResult.data || [];
      if (teamRow) F.setTeamLogos([teamRow]);
    }
    playerRows = mergePlayers(playerRows).filter(p => p.team_name === item.name);
    const record = teamRow ? `${Number(teamRow.wins || 0)}–${Number(teamRow.losses || 0)}` : "—";
    const leader = playerRows.filter(p => p.batting_avg != null).sort((a, b) => Number(b.batting_avg) - Number(a.batting_avg))[0];
    const leaders = [
      ["AVG", playerRows.filter(p => p.batting_avg != null).sort((a, b) => Number(b.batting_avg) - Number(a.batting_avg))[0], "batting_avg"],
      ["HOME RUNS", playerRows.filter(p => p.home_runs != null).sort((a, b) => Number(b.home_runs) - Number(a.home_runs))[0], "home_runs"],
      ["RBIs", playerRows.filter(p => p.rbi != null).sort((a, b) => Number(b.rbi) - Number(a.rbi))[0], "rbi"]
    ];
    root.innerHTML = `${pageHeader("CLUB PROFILE", item.name, "Official team page · Fortnite Baller Baseball League")}<section class="profile-hero" style="border-left:4px solid ${F.color(item.name)}"><img src="${F.logo(item.name)}" alt="${item.name} logo"/><div><h1>${F.esc(item.name)}</h1><p>Season 01 · PM: ${F.esc(teamRow?.manager_name || item.manager)}</p></div></section><div class="stats-grid team-profile-stats"><div class="stat-tile"><span>RECORD</span><b>${record}</b></div><div class="stat-tile"><span>ROSTER</span><b>${teamRow?.roster_size ?? playerRows.length}</b></div><div class="stat-tile"><span>STREAK</span><b>${F.esc(teamRow?.streak || "—")}</b></div><div class="stat-tile"><span>SEASON</span><b>01</b></div></div><div class="profile-columns"><section><h2 class="section-page-title">ROSTER</h2><div id="team-roster"><div class="data-table-wrap"><table class="data-table"><thead><tr><th>PLAYER</th><th>POSITION</th></tr></thead><tbody>${playerRows.map(p => `<tr><td>${p.id?.startsWith("local-") ? F.esc(p.display_name) : `<a href="player.html?id=${encodeURIComponent(p.id)}">${F.esc(p.display_name)}</a>`}</td><td>${F.esc(p.position || "—")}</td></tr>`).join("")}</tbody></table></div></div></section><section><h2 class="section-page-title">TEAM LEADERS</h2><div class="team-leaders">${leaders.map(([label, player, key]) => `<div><span>${label}</span><b>${player ? F.esc(player.display_name) : "—"}</b><strong>${player ? F.esc(player[key]) : "No stats"}</strong></div>`).join("")}</div><h2 class="section-page-title recent-games-title">RECENT & UPCOMING GAMES</h2><div id="team-games">${gameRows.length ? gameRows.map(gameLine).join("") : blank("No games available", "The team schedule will appear here.")}</div></section></div>`;
  } else if (page === "standings") {
    let rows = [];
    if (db) { const result = await db.from("teams").select("name,wins,losses,streak,rank").order("rank"); if (!result.error) rows = result.data || []; }
    root.innerHTML = `${pageHeader("SEASON 01", "LEAGUE STANDINGS", "Records, percentage and streaks update as official results are recorded.")}${renderStandings(rows)}`;
  } else if (page === "schedule" || page === "scores") {
    let games = F.schedule;
    if (db) { const result = await db.from("games").select("home_team,away_team,game_date,series,series_number,game_number,status,home_score,away_score").order("series_number").order("game_number"); if (!result.error && result.data?.length) games = result.data; }
    if (page === "schedule") await renderSchedule(games);
    else {
      const finals = games.filter(g => ["final", "live"].includes(g.status)).sort((a, b) => (b.game_date || "").localeCompare(a.game_date || ""));
      root.innerHTML = `${pageHeader("GAME CENTER", "SCORES", "Official game results and live score updates from the FBBL season.")}${finals.length ? `<div class="scores-page-list">${finals.map(gameLine).join("")}</div>` : blank("No scores posted yet", "The league schedule is set. Completed games and live scores will appear here.")}<p class="schedule-hint">See all 20 scheduled games on the <a class="text-link" href="schedule.html">full schedule →</a></p>`;
    }
  } else if (page === "players") {
    let players = [], queryError = "";
    if (db) { const result = await db.from("players").select(PUBLIC_PLAYER_FIELDS).order("display_name"); if (!result.error) players = result.data || []; else queryError = result.error.message; }
    else queryError = "The site is not connected to Supabase. Check config.js.";
    players = mergePlayers(players);
    await renderPlayerDirectory(players, queryError);
  } else if (page === "player") {
    const id = new URLSearchParams(location.search).get("id");
    let player = F.players.find(p => p.id === id) || null;
    if (db && id && !player) { const result = await db.from("players").select(PUBLIC_PLAYER_FIELDS).eq("id", id).maybeSingle(); if (!result.error) player = result.data; }
    if (!player) { root.innerHTML = `${pageHeader("PLAYER PROFILE", "PLAYER NOT FOUND", "No player profile is available for this link yet.")}<a class="text-link" href="players.html">Back to players →</a>`; return; }
    const playerMeta = [player.team_name, player.position, player.jersey_number == null ? "" : `#${player.jersey_number}`].filter(Boolean).map(F.esc).join(" · ");
    root.innerHTML = `${pageHeader("PLAYER PROFILE", F.esc(player.display_name))}<section class="profile-hero">${player.avatar_url ? `<div class="player-avatar large-avatar"><img src="${F.esc(player.avatar_url)}" alt=""/></div>` : ""}<div><h1 class="profile-player-name">${playerMark(player.team_name)}${F.esc(player.display_name)}</h1><p>${playerMeta}</p></div></section><h2 class="section-page-title profile-stats-title">PLAYER STATISTICS</h2><div class="stats-grid">${[["GP", "games_played"], ["AB", "at_bats"], ["H", "hits"], ["HR", "home_runs"], ["RBI", "rbi"], ["R", "runs"], ["BB", "walks"], ["SO", "batting_strikeouts"], ["SB", "stolen_bases"], ["AVG", "batting_avg"], ["OBP", "on_base_pct"], ["W", "pitcher_wins"], ["IP", "innings_pitched"], ["ER", "earned_runs"], ["ERA", "era"], ["PITCHING K", "pitcher_strikeouts"]].map(([label, key]) => `<div class="stat-tile"><span>${label}</span><b>${player[key] ?? "—"}</b></div>`).join("")}</div>`;
  } else if (page === "stats") {
    let players = [];
    if (db) { const result = await db.from("players").select(PUBLIC_PLAYER_FIELDS); if (!result.error) players = result.data || []; }
    renderStatLeaderboards(players);
  } else if (page === "news") {
    let articles = [];
    if (db) { const result = await db.from("news").select("id,title,category,excerpt,body,image_url,published_at").eq("status", "published").order("published_at", { ascending: false }); if (!result.error) articles = result.data || []; }
    root.innerHTML = `${pageHeader("AROUND THE LEAGUE", "FBBL NEWS", "Official league announcements, game recaps and team updates.")}${articles.length ? `<div class="articles-list">${articles.map(a => `<article class="article-card">${a.image_url ? `<img src="${F.esc(a.image_url)}" alt=""/>` : ""}<div><p class="story-meta">${F.esc(a.category || "LEAGUE NEWS")} · ${a.published_at ? new Date(a.published_at).toLocaleDateString() : ""}</p><h2>${F.esc(a.title)}</h2><p>${F.esc(a.excerpt || a.body || "")}</p></div></article>`).join("")}</div>` : blank("No articles published yet", "FBBL news and announcements will be posted here by league administrators.")}`;
  } else if (page === "awards") {
    let awards = [];
    if (db) { const result = await db.from("awards").select("title,season,recipient,team_name,details,awarded_at").order("awarded_at", { ascending: false }); if (!result.error) awards = result.data || []; }
    const awardGroups = [
      { title: "Major Awards", categories: [["MVP", "National League"], ["MVP", "American League"], ["Cy Young", "National League"], ["Cy Young", "American League"], ["ROTY", "League-wide"]] },
      { title: "Management & Batting", categories: [["PM of the Year", "League-wide"], ["Batting Title (Sifi Award)", "National League"], ...[1, 2, 3].flatMap(n => [[`Silver Slugger ${n}`, "National League"], [`Silver Slugger ${n}`, "American League"]])] },
      { title: "Fielding", categories: [["Platinum Glove", "National League"], ...["National League", "American League"].flatMap(league => ["RF", "LF", "P"].map(position => [`Gold Glove · ${league} · ${position}`, league]))] },
      { title: "Special Recognition", categories: [["FBBL Best Duo", "League-wide"], ["LMVP", "League-wide"]] }
    ];
    const seasonAwards = awards.filter(a => String(a.season).replace(/^0+/, "") === "1");
    root.innerHTML = `${pageHeader("RECOGNITION · SEASON 1", "FBBL AWARDS", "Season 1 award categories. Winners will appear as the league announces them.")}<div class="award-groups">${awardGroups.map(group => `<section class="award-group"><header class="award-group-heading"><h2>${F.esc(group.title)}</h2><span>${group.categories.length} awards</span></header><div class="awards-grid">${group.categories.map(([title, league]) => { const recordTitle = league === "League-wide" ? title : `${title} — ${league}`; const winner = seasonAwards.find(a => a.title.toLowerCase() === recordTitle.toLowerCase()); return `<article class="award-card"><span>${F.esc(league.toUpperCase())}</span><h3>${F.esc(title)}</h3><b>${winner ? F.esc(winner.recipient) : "Winner to be announced"}</b>${winner ? `<p>${F.esc(winner.team_name || "")} ${F.esc(winner.details || "")}</p>` : ""}</article>`; }).join("")}</div></section>`).join("")}</div><p class="schedule-hint">Past season winners are collected in <a class="text-link" href="history.html">League History →</a></p>`;
  } else if (page === "history") {
    let awards = [], games = [];
    if (db) {
      const [awardResult, gameResult] = await Promise.all([
        db.from("awards").select("title,season,recipient,team_name,details,awarded_at").order("awarded_at", { ascending: false }),
        db.from("games").select("series,series_number,game_number,home_team,away_team,home_score,away_score,status,game_date").eq("status", "final").order("series_number").order("game_number")
      ]);
      if (!awardResult.error) awards = awardResult.data || [];
      if (!gameResult.error) games = gameResult.data || [];
    }
    const seasons = [...new Set(awards.map(a => String(a.season)))];
    root.innerHTML = `${pageHeader("THE ARCHIVE", "LEAGUE HISTORY", "Season award winners and completed game results, recorded as the FBBL grows.")}<div class="history-section"><div class="section-heading"><h2>SEASON AWARDS</h2></div>${seasons.length ? seasons.map(season => `<section class="history-season"><h3>SEASON ${F.esc(season)}</h3><div class="awards-grid">${awards.filter(a => String(a.season) === season).map(a => `<article class="award-card"><span>FBBL HONORS</span><h2>${F.esc(a.title)}</h2><b>${F.esc(a.recipient)}</b><p>${F.esc(a.team_name || "")} ${F.esc(a.details || "")}</p></article>`).join("")}</div></section>`).join("") : blank("No award history yet", "Season award winners will be archived here after they are entered in the admin page.")}</div><div class="history-section"><div class="section-heading"><h2>COMPLETED GAMES</h2></div>${games.length ? `<div class="schedule-list">${games.map(gameLine).join("")}</div>` : blank("No completed games yet", "Final scores will be kept here as the season is played.")}</div>`;
  }
}

start();

