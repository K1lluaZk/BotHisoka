import { ChatInputCommandInteraction, SlashCommandBuilder, User } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { findOrCreateUser, transferCoins } from "../../modules/economy/economy.service.js";
import { successEmbed, errorEmbed } from "../../discord/builders/embeds.js";
import { formatCoins } from "../../shared/formatters.js";
import { BotError } from "../../shared/errors.js";
import { requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("pay")
    .setDescription("Transfer coins to another member")
    .addUserOption((opt) => opt.setName("user").setDescription("Recipient").setRequired(true))
    .addIntegerOption((opt) =>
      opt.setName("amount").setDescription("Amount to send").setRequired(true).setMinValue(1),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const guildId = requireGuild(interaction.guildId);
    const recipient = interaction.options.getUser("user", true) as User;
    const amount = BigInt(interaction.options.getInteger("amount", true));

    if (recipient.id === interaction.user.id) {
      await interaction.reply({ embeds: [errorEmbed("You cannot pay yourself.")], ephemeral: true });
      return;
    }
    if (recipient.bot) {
      await interaction.reply({ embeds: [errorEmbed("You cannot pay bots.")], ephemeral: true });
      return;
    }

    try {
      const fromUser = await findOrCreateUser(interaction.user.id);
      const toUser = await findOrCreateUser(recipient.id);
      await transferCoins(fromUser.id, toUser.id, guildId, amount);

      await interaction.reply({
        embeds: [
          successEmbed(
            "Transfer Complete",
            `Sent **${formatCoins(amount)}** coins to **${recipient.username}**.`,
          ),
        ],
      });
    } catch (error) {
      const message = error instanceof BotError ? error.userMessage : "Transfer failed.";
      await interaction.reply({ embeds: [errorEmbed(message)], ephemeral: true });
    }
  },
};

registerCommand(command);
export default command;
