require("dotenv").config();
const { Client, Events, GatewayIntentBits, EmbedBuilder } = require("discord.js");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supabaseKey = process.env.SUPABASE_SECRET_KEY;
const sampleTeams = [
  { name: "Cardinals", wins: 0, losses: 0, rank: 1 },
  { name: "Yankees", wins: 0, losses: 0, rank: 2 },
  { name: "Red Sox", wins: 0, losses: 0, rank: 3 },
  { name: "Dodgers", wins: 0, losses: 0, rank: 4 }
];
const sampleGames = [
  { home_team: "Cardinals", away_team: "Yankees", game_date: null, status: "upcoming" },
  { home_team: "Red Sox", away_team: "Dodgers", game_date: null, status: "upcoming" }
];

async function readTable(table, query) {
  if (!supabaseUrl || !supabaseKey) return table === "teams" ? sampleTeams : sampleGames;
  const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } });
  if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
  return response.json();
}

client.once(Events.ClientReady, readyClient => console.log(`FBBL bot is online as ${readyClient.user.tag}`));
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  try {
    if (interaction.commandName === "fbbl") {
      await interaction.reply("⚾ **FBBL — Fortnite Baseball League**\nDrop in, step up to the plate, and make your mark. Check `/standings` and `/schedule` for league updates.");
      return;
    }
    if (interaction.commandName === "standings") {
      const teams = await readTable("teams", "select=name,wins,losses,rank&order=rank.asc&limit=20");
      const rows = teams.map(team => `**${team.rank}. ${team.name}** — ${team.wins}-${team.losses}`).join("\n") || "No teams have been added yet.";
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0xc6f36b).setTitle("FBBL Standings").setDescription(rows)] });
      return;
    }
    if (interaction.commandName === "schedule") {
      const count = interaction.options.getInteger("count") || 5;
      const games = await readTable("games", `select=home_team,away_team,game_date,status&game_date=gte.${encodeURIComponent(new Date().toISOString())}&order=game_date.asc&limit=${count}`);
      const rows = games.map(game => {
        const date = game.game_date ? `<t:${Math.floor(new Date(game.game_date).getTime() / 1000)}:F>` : "Date to be announced";
        return `**${game.home_team} vs ${game.away_team}**\n${date} · ${game.status}`;
      }).join("\n\n") || "No upcoming games are posted yet.";
      await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x4388bb).setTitle("Upcoming FBBL Games").setDescription(rows)] });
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
