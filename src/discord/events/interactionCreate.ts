import {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Client,
  Interaction,
} from "discord.js";
import { commands } from "../../commands/index.js";
import { handleStoreAutocomplete } from "../../commands/store/store-buy.js";
import { errorEmbed } from "../builders/embeds.js";
import { logger } from "../../shared/logger.js";
import { BotError } from "../../shared/errors.js";

export function registerInteractionCreateEvent(client: Client): void {
  client.on("interactionCreate", async (interaction: Interaction) => {
    if (interaction.isAutocomplete()) {
      await handleAutocomplete(interaction);
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    const command = commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction as ChatInputCommandInteraction);
    } catch (error) {
      logger.error({ error, command: interaction.commandName }, "Command execution failed");

      const message = error instanceof BotError ? error.userMessage : "An unexpected error occurred.";
      const payload = { embeds: [errorEmbed(message)], ephemeral: true };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload).catch(() => undefined);
      } else {
        await interaction.reply(payload).catch(() => undefined);
      }
    }
  });
}

async function handleAutocomplete(interaction: AutocompleteInteraction): Promise<void> {
  if (interaction.commandName === "store" && interaction.options.getSubcommand() === "buy") {
    await handleStoreAutocomplete(interaction);
    return;
  }

  if (interaction.commandName === "admin") {
    const group = interaction.options.getSubcommandGroup(false);
    const sub = interaction.options.getSubcommand(false);
    if (group === "store" && (sub === "edit" || sub === "remove")) {
      await handleStoreAutocomplete(interaction);
    }
  }
}
