import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { LEADERBOARD_SIZE } from "../../config/constants.js";
import { infoEmbed } from "../../discord/builders/embeds.js";
import {
  getBalanceLeaderboard,
  getEarningsLeaderboard,
  getVoiceLeaderboard,
} from "../../modules/stats/stats.service.js";
import { formatCoins, formatDuration } from "../../shared/formatters.js";
import { requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("rank")
    .setDescription("View leaderboards")
    .addSubcommand((sub) =>
      sub
        .setName("balance")
        .setDescription("Top users by balance")
        .addStringOption((opt) =>
          opt
            .setName("period")
            .setDescription("Time period")
            .addChoices({ name: "All Time", value: "alltime" }),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("voice")
        .setDescription("Top users by voice time")
        .addStringOption((opt) =>
          opt
            .setName("period")
            .setDescription("Time period")
            .addChoices(
              { name: "Today", value: "daily" },
              { name: "All Time", value: "alltime" },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("earnings")
        .setDescription("Top users by coins earned")
        .addStringOption((opt) =>
          opt
            .setName("period")
            .setDescription("Time period")
            .addChoices(
              { name: "Today", value: "daily" },
              { name: "This Week", value: "weekly" },
              { name: "All Time", value: "alltime" },
            ),
        ),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const guildId = requireGuild(interaction.guildId);
    const sub = interaction.options.getSubcommand();

    if (sub === "balance") {
      const entries = await getBalanceLeaderboard(guildId, LEADERBOARD_SIZE);
      const lines = entries.map(
        (e) => `**#${e.rank}** <@${e.discordUserId}> — ${formatCoins(e.balance)} coins`,
      );
      await interaction.reply({
        embeds: [infoEmbed("Balance Leaderboard").setDescription(lines.join("\n") || "No data yet.")],
      });
    } else if (sub === "voice") {
      const period = (interaction.options.getString("period") ?? "alltime") as "daily" | "alltime";
      const entries = await getVoiceLeaderboard(guildId, period, LEADERBOARD_SIZE);
      const lines = entries.map(
        (e) => `**#${e.rank}** <@${e.discordUserId}> — ${formatDuration(e.seconds)}`,
      );
      await interaction.reply({
        embeds: [
          infoEmbed(`Voice Leaderboard (${period})`).setDescription(lines.join("\n") || "No data yet."),
        ],
      });
    } else if (sub === "earnings") {
      const period = (interaction.options.getString("period") ?? "alltime") as
        | "daily"
        | "weekly"
        | "alltime";
      const entries = await getEarningsLeaderboard(guildId, period, LEADERBOARD_SIZE);
      const lines = entries.map(
        (e) => `**#${e.rank}** <@${e.discordUserId}> — ${formatCoins(e.earned)} coins`,
      );
      await interaction.reply({
        embeds: [
          infoEmbed(`Earnings Leaderboard (${period})`).setDescription(lines.join("\n") || "No data yet."),
        ],
      });
    }
  },
};

registerCommand(command);
export default command;
