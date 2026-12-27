(() => {
  const teams = [
    { name: "Cardinals", logo: "team-cardinals.png", color: "#c41e3a", manager: "BJP" },
    { name: "Yankees", logo: "team-yankees.png", color: "#163a70", manager: "blue c red c" },
    { name: "Red Sox", logo: "team-red-sox.png", color: "#bd3039", manager: "Tony Diaz" },
    { name: "Dodgers", logo: "team-dodgers.png", color: "#005a9c", manager: "G_hopoff" }
  ];
  const players = [
    ["BJP", "Cardinals", 96], ["AURA Tuck", "Cardinals", 89], ["FRANK VØRTEX", "Cardinals", 91], ["THE snipes", "Cardinals", 88],
    ["G_hopoff", "Dodgers", 84], ["MikeProdz", "Dodgers", 70], ["SiFi", "Dodgers", 82], ["Boomy", "Dodgers", 94],
    ["blue c red c", "Yankees", 93], ["Brens", "Yankees", 89], ["DaneChris3", "Yankees", 90], ["ego revis", "Yankees", 99],
    ["Tony Diaz", "Red Sox", 91], ["xavis", "Red Sox", 89], ["ZND_King(him)/special", "Red Sox", 92], ["𝓐𝓙", "Red Sox", 76]
  ].map(([display_name, team_name, overall_rating]) => ({ id: `local-${team_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${display_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, display_name, team_name, overall_rating }));
  const seriesPairs = [
    [["Cardinals", "Red Sox"], ["Dodgers", "Yankees"]],
    [["Red Sox", "Dodgers"], ["Yankees", "Cardinals"]],
    [["Cardinals", "Dodgers"], ["Red Sox", "Yankees"]],
    [["Yankees", "Cardinals"], ["Dodgers", "Red Sox"]],
    [["Red Sox", "Cardinals"], ["Yankees", "Dodgers"]],
    [["Dodgers", "Cardinals"], ["Yankees", "Red Sox"]],
    [["Cardinals", "Yankees"], ["Red Sox", "Dodgers"]],
    [["Dodgers", "Yankees"], ["Cardinals", "Red Sox"]],
    [["Yankees", "Red Sox"], ["Dodgers", "Cardinals"]],
    [["Red Sox", "Yankees"], ["Cardinals", "Dodgers"]]
  ];
  const schedule = seriesPairs.flatMap((pairs, index) => pairs.map(([home, away], gameIndex) => ({
    home_team: home, away_team: away, series: `Series ${index + 1}`, series_number: index + 1,
    game_number: gameIndex + 1, status: "upcoming", game_date: null, home_score: null, away_score: null
  })));
  const nav = [
    ["Home", "index.html"], ["News", "news.html"], ["Scores", "scores.html"], ["Schedule", "schedule.html"],
    ["Standings", "standings.html"], ["Teams", "teams.html"], ["Players", "players.html"],
    ["Statistics", "stats.html"], ["Awards", "awards.html"], ["History", "history.html"]
  ];
  const file = location.pathname.split("/").pop() || "index.html";
  const logoOverrides = new Map(), colorOverrides = new Map();
  const header = document.querySelector("#site-header");
  if (header) {
    header.innerHTML = `<header class="site-header" id="top"><a class="site-brand" href="index.html" aria-label="FBBL home"><img src="assets/neon-blue-fbbl-crest.png" alt="" /><span class="brand-copy"><b>FBBL</b><small>FORTNITE BALLER BASEBALL LEAGUE</small></span></a><nav class="site-nav" id="site-nav" aria-label="Main navigation">${nav.map(([label, href]) => `<a href="${href}" ${file === href ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav><div class="header-actions"><a class="header-discord" href="https://discord.gg/dFbknzvaZ" target="_blank" rel="noreferrer">Join Discord ↗</a><button class="nav-toggle" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="site-nav">☰</button></div></header>`;
    const toggle = header.querySelector(".nav-toggle");
    toggle.addEventListener("click", () => {
      const menu = header.querySelector(".site-nav");
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      menu.classList.toggle("mobile-menu-open", open);
    });
  }
  const footer = document.querySelector("#site-footer");
  if (footer) footer.innerHTML = `<footer class="site-footer"><a class="footer-brand" href="index.html"><img src="assets/neon-blue-fbbl-crest.png" alt="" /><b>FBBL</b></a><span>FORTNITE BALLER BASEBALL LEAGUE · SEASON 01</span><nav class="footer-links" aria-label="Footer navigation">${nav.slice(1).map(([label, href]) => `<a href="${href}">${label}</a>`).join("")}<a href="admin.html">Admin</a></nav><a href="#top">BACK TO TOP ↑</a></footer>`;
  window.FBBL = {
    teams, players, schedule,
    esc: value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]),
    team: name => teams.find(team => team.name.toLowerCase() === String(name || "").toLowerCase()),
    logo: name => { const item = teams.find(row => row.name.toLowerCase() === String(name || "").toLowerCase()); return item ? (logoOverrides.get(item.name) || `assets/${item.logo}`) : ""; },
    color: name => { const item = teams.find(row => row.name.toLowerCase() === String(name || "").toLowerCase()); return item ? (colorOverrides.get(item.name) || item.color) : "#1478f2"; },
    setTeamLogos: rows => (rows || []).forEach(row => { if (row.logo_url) logoOverrides.set(row.name, row.logo_url); if (row.color) colorOverrides.set(row.name, row.color); }),
    client: () => {
      const config = window.FBBL_CONFIG || {};
      if (!config.supabaseUrl || !config.supabasePublishableKey || !window.supabase) return null;
      return window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey);
    },
    pct: (wins, losses) => Number(wins) + Number(losses) ? (Number(wins) / (Number(wins) + Number(losses))).toFixed(3).replace(/^0/, "") : "—",
    formatDate: value => value ? new Date(value).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "TEAM-ARRANGED TIME"
  };
})();

