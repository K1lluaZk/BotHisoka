import {
  ChatInputCommandInteraction,
  Collection,
  REST,
  Routes,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";
import { getEnv } from "../config/env.js";
import { logger } from "../shared/logger.js";

export type CommandData =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder;

export interface BotCommand {
  data: CommandData;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export const commands = new Collection<string, BotCommand>();

export function registerCommand(command: BotCommand): void {
  commands.set(command.data.name, command);
}

export async function deployCommands(): Promise<void> {
  const env = getEnv();
  const rest = new REST().setToken(env.DISCORD_TOKEN);
  const body = [...commands.values()].map((cmd) => cmd.data.toJSON());

  if (env.DEV_GUILD_ID) {
    await rest.put(Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.DEV_GUILD_ID), {
      body,
    });
    logger.info({ guildId: env.DEV_GUILD_ID, count: body.length }, "Deployed guild commands");
  } else {
    await rest.put(Routes.applicationCommands(env.DISCORD_CLIENT_ID), { body });
    logger.info({ count: body.length }, "Deployed global commands");
  }
}
