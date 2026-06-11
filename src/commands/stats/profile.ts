import { ChatInputCommandInteraction, SlashCommandBuilder, User } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { economyEmbed } from "../../discord/builders/embeds.js";
import { findOrCreateUser } from "../../modules/economy/economy.service.js";
import { getUserProfile } from "../../modules/stats/stats.service.js";
import { formatCoins, formatDuration } from "../../shared/formatters.js";
import { requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("View economy profile and stats")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("User to view").setRequired(false),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const guildId = requireGuild(interaction.guildId);
    const target = (interaction.options.getUser("user") ?? interaction.user) as User;

    const user = await findOrCreateUser(target.id);
    const profile = await getUserProfile(user.id, guildId);

    const sessionLabel =
      profile.sessionStatus === "active"
        ? "Earning now"
        : profile.sessionStatus === "paused"
          ? "Paused (AFK/muted)"
          : "Not in voice";

    const embed = economyEmbed(`${target.username}'s Profile`)
      .setThumbnail(target.displayAvatarURL())
      .addFields(
        { name: "Balance", value: `${formatCoins(profile.balance)} coins`, inline: true },
        { name: "Total Earned", value: formatCoins(profile.totalEarned), inline: true },
        { name: "Total Spent", value: formatCoins(profile.totalSpent), inline: true },
        { name: "Voice Time", value: formatDuration(profile.totalVoiceSeconds), inline: true },
        { name: "Today in Voice", value: formatDuration(profile.dailyVoiceSeconds), inline: true },
        { name: "Earned Today", value: formatCoins(profile.dailyEarned), inline: true },
        { name: "Voice Status", value: sessionLabel, inline: false },
      );

    if (profile.title) {
      embed.addFields({ name: "Title", value: profile.title, inline: true });
    }
    if (profile.badge) {
      embed.addFields({ name: "Badge", value: profile.badge, inline: true });
    }

    await interaction.reply({ embeds: [embed] });
  },
};

registerCommand(command);
export default command;
