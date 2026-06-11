import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { infoEmbed } from "../../discord/builders/embeds.js";

const HELP_TOPICS: Record<string, string> = {
  economy: "**/balance** — View coin balance\n**/pay** — Send coins to another user\n**/transactions** — View transaction history",
  store: "**/store list** — View store items\n**/store buy** — Purchase an item\n**/store inventory** — View active rewards",
  stats: "**/profile** — View profile and voice stats\n**/rank balance** — Balance leaderboard\n**/rank voice** — Voice time leaderboard\n**/rank earnings** — Earnings leaderboard",
  admin:
    "**/admin economy** — Enable/disable, set rate, cap, exclusions, role bonuses\n**/admin store** — Add, edit, remove items\n**/admin user** — Adjust balance or reset user\n**/admin stats** — Guild economy overview",
};

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Bot command reference")
    .addStringOption((opt) =>
      opt
        .setName("topic")
        .setDescription("Help topic")
        .addChoices(
          { name: "Economy", value: "economy" },
          { name: "Store", value: "store" },
          { name: "Stats", value: "stats" },
          { name: "Admin", value: "admin" },
        ),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const topic = interaction.options.getString("topic");

    if (topic && HELP_TOPICS[topic]) {
      await interaction.reply({
        embeds: [infoEmbed(`Help: ${topic}`).setDescription(HELP_TOPICS[topic])],
        ephemeral: true,
      });
      return;
    }

    const overview = Object.entries(HELP_TOPICS)
      .map(([key, value]) => `**${key}**\n${value}`)
      .join("\n\n");

    await interaction.reply({
      embeds: [
        infoEmbed("BotHisoka Help").setDescription(
          `${overview}\n\nUse \`/help topic:<category>\` for details.\n\nEarn coins by staying in voice channels!`,
        ),
      ],
      ephemeral: true,
    });
  },
};

registerCommand(command);
export default command;
