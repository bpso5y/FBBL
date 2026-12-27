const F = window.FBBL;
const adminRoot = document.querySelector("#admin-root");
const adminDb = F.client();
const e = F.esc;
const teamOptions = `<option value="">No team</option>${F.teams.map(t => `<option>${e(t.name)}</option>`).join("")}`;
const definitions = [
  { id: "teams", title: "Teams", table: "teams", fields: [["name", "Team name", "text", true], ["manager_name", "PM", "text"], ["color", "Team color", "color"], ["rank", "Display rank", "number"], ["wins", "Wins", "number"], ["losses", "Losses", "number"], ["streak", "Streak", "text"], ["roster_size", "Roster size", "number"], ["logo_url", "Logo image URL", "text"], ["logo_file", "Upload logo image", "file"]], columns: ["name", "manager_name", "wins", "losses"] },
  { id: "players", title: "Players and statistics", table: "players", fields: [["display_name", "Player name", "text", true], ["team_name", "Team", "select"], ["overall_rating", "Overall rating", "number"], ["position", "Position", "text"], ["jersey_number", "Jersey number", "number"], ["avatar_url", "Player image URL", "text"], ["avatar_file", "Upload player image", "file"], ["games_played", "Games played", "number"], ["at_bats", "At bats", "number"], ["hits", "Hits", "number"], ["home_runs", "Home runs", "number"], ["rbi", "RBIs", "number"], ["runs", "Runs", "number"], ["walks", "Walks", "number"], ["batting_strikeouts", "Batting strikeouts", "number"], ["stolen_bases", "Stolen bases", "number"], ["batting_avg", "Batting average (calculated)", "number"], ["on_base_pct", "On-base percentage (calculated)", "number"], ["pitcher_wins", "Pitcher wins", "number"], ["innings_pitched", "Innings pitched", "number"], ["earned_runs", "Earned runs allowed", "number"], ["era", "ERA (calculated)", "number"], ["pitcher_strikeouts", "Pitching strikeouts", "number"]], columns: ["display_name", "team_name", "overall_rating", "position"] },
  { id: "games", title: "Schedule and scores", table: "games", fields: [["series_number", "Series number", "number", true], ["game_number", "Game in series", "number", true], ["home_team", "Home team", "select-team", true], ["away_team", "Away team", "select-team", true], ["status", "Status", "status", true], ["game_date", "Optional date and time", "datetime-local"], ["home_score", "Home score", "number"], ["away_score", "Away score", "number"]], columns: ["series", "game_number", "home_team", "away_team", "status"] },
  { id: "news", title: "News articles", table: "news", fields: [["title", "Headline", "text", true], ["category", "Category", "category", true], ["excerpt", "Short summary", "text"], ["body", "Article text", "textarea"], ["image_url", "Image URL", "text"], ["image_file", "Upload article image", "file"], ["status", "Publish status", "publish", true]], columns: ["title", "category", "status", "published_at"] },
  { id: "awards", title: "League awards", table: "awards", fields: [["title", "Award name", "text", true], ["season", "Season", "text", true], ["recipient", "Winner", "text", true], ["team_name", "Team", "select"], ["details", "Details", "text"], ["awarded_at", "Award date", "date"]], columns: ["title", "season", "recipient", "team_name"] }
];

function fieldInput([key, label, type, required]) {
  if (type === "file") return `<label>${e(label)}<input name="${key}" type="file" accept="image/png,image/jpeg,image/webp" /></label>`;
  if (type === "textarea") return `<label class="wide">${e(label)}<textarea name="${key}"></textarea></label>`;
  if (type === "select" || type === "select-team") return `<label>${e(label)}<select name="${key}" ${required ? "required" : ""}>${type === "select-team" ? `<option value="">Choose team</option>${F.teams.map(t => `<option>${e(t.name)}</option>`).join("")}` : teamOptions}</select></label>`;
  if (type === "status") return `<label>${e(label)}<select name="${key}" required><option value="upcoming">Upcoming</option><option value="live">Live</option><option value="final">Final</option></select></label>`;
  if (type === "publish") return `<label>${e(label)}<select name="${key}" required><option value="draft">Draft</option><option value="published">Published</option></select></label>`;
  if (type === "category") return `<label>${e(label)}<select name="${key}" required><option>League News</option><option>Transactions</option><option>Game Recap</option><option>Announcement</option></select></label>`;
  return `<label>${e(label)}<input name="${key}" type="${type}" ${required ? "required" : ""} ${type === "number" ? "step=any" : ""}/></label>`;
}

function formMarkup(def) {
  return `<section class="admin-card" id="admin-${def.id}"><h2>${e(def.title)}</h2><form class="admin-form" data-admin-form="${def.id}"><input name="id" type="hidden"/><div class="wide form-message" aria-live="polite"></div>${def.fields.map(fieldInput).join("")}<button class="button button-primary" type="submit">Save ${e(def.title.replace(/s$/, ""))}</button><button class="button button-ghost" type="reset">Clear form</button></form><div class="admin-table-host" data-admin-table="${def.id}"></div></section>`;
}

function showNotConfigured() {
  adminRoot.innerHTML = `<div class="login-card"><p class="eyebrow">LEAGUE OPERATIONS</p><h1>ADMIN ACCESS</h1><p>Connect the site's Supabase URL and publishable key in <b>config.js</b> to enable the protected dashboard. No write access is available until an administrator signs in.</p><a class="text-link" href="index.html">Return to FBBL home →</a></div>`;
}

function showLogin() {
  adminRoot.innerHTML = `<div class="login-card"><p class="eyebrow">LEAGUE OPERATIONS</p><h1>ADMIN ACCESS</h1><p>Sign in with the administrator account created for FBBL. Public visitors cannot edit league information.</p><form id="admin-login"><label>Email<input name="email" type="email" autocomplete="username" required/></label><label>Password<input name="password" type="password" autocomplete="current-password" required/></label><button class="button button-primary" type="submit">Sign in securely →</button><div class="form-message" id="login-message" aria-live="polite"></div></form></div>`;
  adminRoot.querySelector("#admin-login").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form), message = form.querySelector(".form-message");
    message.textContent = "Signing in…";
    const { error } = await adminDb.auth.signInWithPassword({ email: data.get("email"), password: data.get("password") });
    message.textContent = error ? error.message : "Signed in. Checking administrator access…";
    if (!error) await checkSession();
  });
}

function showNotAdmin(user) {
  adminRoot.innerHTML = `<div class="login-card"><p class="eyebrow">ACCESS CHECK</p><h1>ADMIN NOT ENABLED</h1><p>The account <b>${e(user.email || "")}</b> is signed in, but it has not been added to the FBBL admins table. An existing project owner must grant access in Supabase.</p><p>User ID: <code>${e(user.id)}</code></p><button class="button button-ghost" id="admin-signout">Sign out</button></div>`;
  adminRoot.querySelector("#admin-signout").addEventListener("click", () => adminDb.auth.signOut().then(showLogin));
}

function showDashboard(user) {
  adminRoot.innerHTML = `<div class="page-intro"><div><p class="eyebrow">LEAGUE OPERATIONS · ${e(user.email || "")}</p><h1 class="section-page-title">ADMIN DASHBOARD</h1><p>Updates saved here are reflected across the public FBBL website.</p></div><button class="button button-ghost" id="admin-signout">Sign out</button></div><div class="admin-layout"><aside class="admin-sidebar"><h2>EDIT LEAGUE</h2>${definitions.map(d => `<a href="#admin-${d.id}">${e(d.title)}</a>`).join("")}</aside><div class="admin-main">${definitions.map(formMarkup).join("")}</div></div>`;
  adminRoot.querySelector("#admin-signout").addEventListener("click", async () => { await adminDb.auth.signOut(); showLogin(); });
  definitions.forEach(bindDefinition);
}

async function checkSession() {
  const { data: { session } } = await adminDb.auth.getSession();
  if (!session) { showLogin(); return; }
  const { data: allowed, error } = await adminDb.rpc("is_fbbl_admin");
  if (error) {
    adminRoot.innerHTML = `<div class="login-card"><p class="eyebrow">ACCESS CHECK</p><h1>ADMIN CHECK FAILED</h1><p>The signed-in account could not be checked against the FBBL admin list.</p><p class="form-message">${e(error.message)}</p><p>Make sure the FBBL schema has finished running in the connected Supabase project.</p><button class="button button-ghost" id="admin-signout">Sign out</button></div>`;
    adminRoot.querySelector("#admin-signout").addEventListener("click", async () => { await adminDb.auth.signOut(); showLogin(); });
    return;
  }
  if (allowed === true) showDashboard(session.user); else showNotAdmin(session.user);
}

function collectRow(def, form) {
  const data = new FormData(form), row = {};
  for (const [key] of def.fields) {
    if (key.endsWith("_file")) continue;
    let value = data.get(key);
    if (value === "" || value === null) value = null;
      if (value !== null && ["number", "rank", "wins", "losses", "roster_size", "series_number", "game_number", "home_score", "away_score", "jersey_number", "overall_rating", "games_played", "at_bats", "batting_avg", "home_runs", "rbi", "hits", "runs", "walks", "batting_strikeouts", "stolen_bases", "on_base_pct", "slugging_pct", "pitcher_wins", "era", "strikeouts", "earned_runs", "innings_pitched", "pitcher_strikeouts", "putouts"].includes(key)) value = Number(value);
    row[key] = value;
  }
  if (def.id === "games") row.series = `Series ${row.series_number}`;
  if (def.id === "news" && row.status === "published") row.published_at = new Date().toISOString();
  if (def.id === "news" && row.status === "draft") row.published_at = null;
  return row;
}

async function uploadFile(file, folder) {
  if (!file) return null;
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${folder}/${crypto.randomUUID()}-${cleanName}`;
  const { error } = await adminDb.storage.from("fbbl-assets").upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return adminDb.storage.from("fbbl-assets").getPublicUrl(path).data.publicUrl;
}

async function bindDefinition(def) {
  const form = adminRoot.querySelector(`[data-admin-form="${def.id}"]`), host = adminRoot.querySelector(`[data-admin-table="${def.id}"]`), message = form.querySelector(".form-message");
  const refresh = async () => {
    const { data, error } = await adminDb.from(def.table).select("*").order(def.id === "teams" ? "rank" : def.id === "games" ? "series_number" : def.id === "news" ? "created_at" : def.id === "awards" ? "awarded_at" : "created_at", { ascending: true });
    if (error) { host.innerHTML = `<p class="form-message">${e(error.message)}</p>`; return; }
    const rows = data || [];
    const savedRows = new Map(rows.map(row => [String(row.id), row]));
    host.innerHTML = rows.length ? `<div class="data-table-wrap"><table class="data-table"><thead><tr>${def.columns.map(k => `<th>${e(k.replaceAll("_", " ").toUpperCase())}</th>`).join("")}<th>ACTIONS</th></tr></thead><tbody>${rows.map(row => `<tr><td colspan="${def.columns.length + 1}"><div class="admin-row" data-row-id="${e(row.id)}">${def.columns.map(key => `<span>${e(row[key] ?? "—")}</span>`).join("")}<span class="admin-row-actions"><button type="button" data-edit="${e(row.id)}">Edit</button><button type="button" data-delete="${e(row.id)}">Delete</button></span></div></td></tr>`).join("")}</tbody></table></div>` : `<p class="admin-table-empty">No ${e(def.table)} have been added.</p>`;
    host.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => {
      const row = savedRows.get(button.dataset.edit); form.reset(); form.elements.id.value = row.id;
      Object.entries(row).forEach(([key, value]) => { if (!form.elements[key] || value == null || key === "created_at") return; if (key === "game_date" && value) form.elements[key].value = new Date(value).toISOString().slice(0, 16); else form.elements[key].value = value; });
      message.textContent = `Editing saved ${def.id === "games" ? "game" : def.id.slice(0, -1)}.`; form.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    host.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", async () => {
      if (!window.confirm("Delete this record from the FBBL database?")) return;
      const { error } = await adminDb.from(def.table).delete().eq("id", button.dataset.delete);
      message.textContent = error ? error.message : "Record deleted."; await refresh();
    }));
  };
  form.addEventListener("reset", () => { setTimeout(() => { form.elements.id.value = ""; message.textContent = ""; }, 0); });
  form.addEventListener("submit", async event => {
    event.preventDefault(); message.textContent = "Saving…";
    try {
      const row = collectRow(def, form);
      const fileKey = def.id === "teams" ? "logo_file" : def.id === "players" ? "avatar_file" : def.id === "news" ? "image_file" : null;
      if (fileKey) {
        const file = form.elements[fileKey].files[0];
        const urlKey = def.id === "teams" ? "logo_url" : def.id === "players" ? "avatar_url" : "image_url";
        const url = await uploadFile(file, def.id);
        if (url) row[urlKey] = url;
      }
      const id = form.elements.id.value;
      const result = id ? await adminDb.from(def.table).update(row).eq("id", id) : await adminDb.from(def.table).insert(row);
      if (result.error) throw result.error;
      form.reset(); message.textContent = "Saved. Public pages will show the update."; await refresh();
    } catch (error) { message.textContent = error.message || "Could not save this record."; }
  });
  await refresh();
}

if (!adminDb) showNotConfigured();
else checkSession().catch(error => { adminRoot.innerHTML = `<div class="login-card"><h1>Admin unavailable</h1><p>${e(error.message)}</p></div>`; });

