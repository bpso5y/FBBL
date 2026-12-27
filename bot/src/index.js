require("dotenv").config();
const { Client, Events, GatewayIntentBits, EmbedBuilder } = require("discord.js");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supabaseKey = process.env.SUPABASE_SECRET_KEY;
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
const sampleGames = seriesPairs.flatMap((games, seriesIndex) => games.map(([home_team, away_team], gameIndex) => ({
  home_team, away_team, game_date: null, status: "upcoming", series: `Series ${seriesIndex + 1}`,
  series_number: seriesIndex + 1, game_number: gameIndex + 1
})));

async function readTable(table, query) {
  if (!supabaseUrl || !supabaseKey) return table === "teams" ? [] : sampleGames;
  const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } });
  if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
  return response.json();
}

client.once(Events.ClientReady, readyClient => console.log(`FBBL bot is online as ${readyClient.user.tag}`));
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  try {
    if (interaction.commandName === "fbbl") {
      await interaction.reply("⚾ **FBBL — Fortnite Baller Baseball League**\nCheck `/standings` and `/schedule` for official league updates.");
      return;
    }
    if (interaction.commandName === "standings") {
      const teams = await readTable("teams", "select=name,wins,losses,rank&order=rank.asc&limit=20");
      const rows = teams.map((team, index) => `**${team.rank || index + 1}. ${team.name}** — ${team.wins}-${team.losses}`).join("\n") || "Official standings will show here when the FBBL database is connected.";
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x1478f2).setTitle("FBBL Standings").setDescription(rows)] });
      return;
    }
    if (interaction.commandName === "schedule") {
      const count = interaction.options.getInteger("count") || 5;
      const games = await readTable("games", `select=home_team,away_team,game_date,status,series,series_number,game_number&status=eq.upcoming&order=series_number.asc,game_number.asc&limit=${count}`);
      const rows = games.map(game => {
        const when = game.game_date ? `<t:${Math.floor(new Date(game.game_date).getTime() / 1000)}:F>` : "Teams arrange playing time";
        return `**${game.series || `Series ${game.series_number}`} · Game ${game.game_number}: ${game.home_team} vs ${game.away_team}**\n${when}`;
      }).join("\n\n") || "No upcoming games are posted yet.";
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x1478f2).setTitle("Upcoming FBBL Games").setDescription(rows)] });
    }
  } catch (error) {
    console.error(error);
    const response = { content: "I couldn’t load that league info right now. Try again in a moment.", ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(response);
    else await interaction.reply(response);
  }
});

if (!process.env.DISCORD_TOKEN) throw new Error("Set DISCORD_TOKEN in bot/.env first.");
client.login(process.env.DISCORD_TOKEN);
