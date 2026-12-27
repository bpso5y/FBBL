"""Register FBBL slash commands with Discord once before starting the bot."""

import asyncio
import os

import discord
from dotenv import load_dotenv

from main import DISCORD_TOKEN, GUILD_ID, bot

load_dotenv()


async def register():
    if not DISCORD_TOKEN:
        raise RuntimeError("Set DISCORD_TOKEN in bot/.env first.")
    await bot.login(DISCORD_TOKEN)
    if GUILD_ID:
        guild = discord.Object(id=int(GUILD_ID))
        bot.tree.copy_global_to(guild=guild)
        commands = await bot.tree.sync(guild=guild)
        print(f"Registered {len(commands)} commands in guild {GUILD_ID}.")
    else:
        commands = await bot.tree.sync()
        print(f"Registered {len(commands)} global commands. Global sync can take a little time to appear.")
    await bot.close()


if __name__ == "__main__":
    asyncio.run(register())

