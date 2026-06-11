import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { getEnv } from "../../config/env.js";

const startTime = Date.now();

const command: BotCommand = {
  data: new SlashCommandBuilder().setName("ping").setDescription("Check bot latency and uptime"),
  async execute(interaction: ChatInputCommandInteraction) {
    const sent = Date.now();
    const uptime = Math.floor((Date.now() - startTime) / 1000);
    await interaction.reply({
      content: `Pong! Latency: ${sent - interaction.createdTimestamp}ms | API: ${Math.round(interaction.client.ws.ping)}ms | Uptime: ${uptime}s | Env: ${getEnv().NODE_ENV}`,
      ephemeral: true,
    });
  },
};

registerCommand(command);

export default command;
