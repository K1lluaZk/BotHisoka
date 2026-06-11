import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { TRANSACTIONS_PAGE_SIZE } from "../../config/constants.js";
import { infoEmbed } from "../../discord/builders/embeds.js";
import { findOrCreateUser } from "../../modules/economy/economy.service.js";
import { getUserTransactions } from "../../modules/stats/stats.service.js";
import { formatCoins } from "../../shared/formatters.js";
import { requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("transactions")
    .setDescription("View your recent transaction history")
    .addIntegerOption((opt) =>
      opt.setName("page").setDescription("Page number").setMinValue(1).setRequired(false),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const guildId = requireGuild(interaction.guildId);
    const page = interaction.options.getInteger("page") ?? 1;

    const user = await findOrCreateUser(interaction.user.id);
    const { transactions, total, pages } = await getUserTransactions(
      user.id,
      guildId,
      page,
      TRANSACTIONS_PAGE_SIZE,
    );

    if (transactions.length === 0) {
      await interaction.reply({ content: "No transactions found.", ephemeral: true });
      return;
    }

    const lines = transactions.map(
      (tx) =>
        `\`${tx.type.padEnd(14)}\` **${formatCoins(tx.amount)}** — ${tx.description ?? "—"} (<t:${Math.floor(tx.createdAt.getTime() / 1000)}:R>)`,
    );

    const embed = infoEmbed("Transaction History")
      .setDescription(lines.join("\n"))
      .setFooter({ text: `Page ${page}/${pages || 1} · ${total} total` });

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

registerCommand(command);
export default command;
