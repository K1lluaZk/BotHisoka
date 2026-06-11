import { ChatInputCommandInteraction, SlashCommandBuilder, User } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { economyEmbed } from "../../discord/builders/embeds.js";
import { findOrCreateUser, getBalance } from "../../modules/economy/economy.service.js";
import { formatCoins } from "../../shared/formatters.js";
import { requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("balance")
    .setDescription("View coin balance")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("User to check").setRequired(false),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    const guildId = requireGuild(interaction.guildId);
    const target = (interaction.options.getUser("user") ?? interaction.user) as User;

    const user = await findOrCreateUser(target.id);
    const balance = await getBalance(user.id, guildId);

    const embed = economyEmbed(`${target.username}'s Balance`)
      .setDescription(`**${formatCoins(balance)}** coins`)
      .setThumbnail(target.displayAvatarURL());

    await interaction.reply({ embeds: [embed] });
  },
};

registerCommand(command);
export default command;
