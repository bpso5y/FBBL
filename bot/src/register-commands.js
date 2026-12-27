require("dotenv").config();
const { REST, Routes, SlashCommandBuilder } = require("discord.js");

const commands = [
  new SlashCommandBuilder().setName("standings").setDescription("Show the current FBBL team standings."),
  new SlashCommandBuilder().setName("schedule").setDescription("Show the next FBBL games.").addIntegerOption(option => option.setName("count").setDescription("Number of games to show (1–10)").setMinValue(1).setMaxValue(10)),
  new SlashCommandBuilder().setName("fbbl").setDescription("Learn about the Fortnite Baseball League.")
].map(command => command.toJSON());

async function main() {
  const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID || !DISCORD_GUILD_ID) throw new Error("Set DISCORD_TOKEN, DISCORD_CLIENT_ID, and DISCORD_GUILD_ID in bot/.env first.");
  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID), { body: commands });
  console.log(`Registered ${commands.length} FBBL commands.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
