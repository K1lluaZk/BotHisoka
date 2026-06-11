import {
  ChannelType,
  ChatInputCommandInteraction,
  GuildMember,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { successEmbed, errorEmbed } from "../../discord/builders/embeds.js";
import {
  addExcludedChannel,
  setCoinsPerMinute,
  setDailyEarnCap,
  setEconomyEnabled,
  setRoleBonus,
} from "../../modules/guild-config/guild-config.service.js";
import { isGuildAdmin, requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("admin")
    .setDescription("Admin commands for economy management")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommandGroup((group) =>
      group
        .setName("economy")
        .setDescription("Economy settings")
        .addSubcommand((sub) =>
          sub
            .setName("enable")
            .setDescription("Enable the voice economy")
            .addBooleanOption((opt) =>
              opt.setName("enabled").setDescription("Enable or disable").setRequired(true),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("rate")
            .setDescription("Set coins earned per minute")
            .addIntegerOption((opt) =>
              opt.setName("coins").setDescription("Coins per minute").setRequired(true).setMinValue(1),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("cap")
            .setDescription("Set daily earning cap per user")
            .addIntegerOption((opt) =>
              opt.setName("amount").setDescription("Daily cap").setRequired(true).setMinValue(1),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("exclude-channel")
            .setDescription("Exclude a voice channel from earning")
            .addChannelOption((opt) =>
              opt
                .setName("channel")
                .setDescription("Voice channel")
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(true),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("bonus-role")
            .setDescription("Set earning multiplier for a role")
            .addRoleOption((opt) => opt.setName("role").setDescription("Role").setRequired(true))
            .addNumberOption((opt) =>
              opt.setName("multiplier").setDescription("Multiplier (e.g. 1.5)").setRequired(true).setMinValue(1),
            ),
        ),
    )
    .addSubcommandGroup((group) =>
      group
        .setName("store")
        .setDescription("Store management")
        .addSubcommand((sub) =>
          sub
            .setName("add")
            .setDescription("Add a store item")
            .addStringOption((opt) => opt.setName("name").setDescription("Item name").setRequired(true))
            .addIntegerOption((opt) =>
              opt.setName("price").setDescription("Price in coins").setRequired(true).setMinValue(1),
            )
            .addStringOption((opt) =>
              opt
                .setName("type")
                .setDescription("Fulfillment type")
                .setRequired(true)
                .addChoices(
                  { name: "Permanent Role", value: "role" },
                  { name: "Temporary Role", value: "temp_role" },
                  { name: "Coin Boost", value: "boost" },
                  { name: "Profile Title", value: "cosmetic_title" },
                ),
            )
            .addRoleOption((opt) =>
              opt.setName("role").setDescription("Role (for role items)").setRequired(false),
            )
            .addIntegerOption((opt) =>
              opt.setName("duration_hours").setDescription("Duration in hours (temp role)").setRequired(false),
            )
            .addNumberOption((opt) =>
              opt.setName("boost_multiplier").setDescription("Boost multiplier").setRequired(false),
            )
            .addIntegerOption((opt) =>
              opt.setName("boost_minutes").setDescription("Boost duration in minutes").setRequired(false),
            )
            .addStringOption((opt) =>
              opt.setName("title").setDescription("Profile title (cosmetic)").setRequired(false),
            )
            .addStringOption((opt) =>
              opt.setName("description").setDescription("Item description").setRequired(false),
            )
            .addIntegerOption((opt) =>
              opt.setName("stock").setDescription("Stock (-1 for unlimited)").setRequired(false),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("edit")
            .setDescription("Edit a store item")
            .addStringOption((opt) =>
              opt.setName("item").setDescription("Item name").setRequired(true).setAutocomplete(true),
            )
            .addIntegerOption((opt) => opt.setName("price").setDescription("New price").setRequired(false))
            .addIntegerOption((opt) => opt.setName("stock").setDescription("New stock").setRequired(false))
            .addBooleanOption((opt) =>
              opt.setName("active").setDescription("Active state").setRequired(false),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("remove")
            .setDescription("Deactivate a store item")
            .addStringOption((opt) =>
              opt.setName("item").setDescription("Item name").setRequired(true).setAutocomplete(true),
            ),
        ),
    )
    .addSubcommandGroup((group) =>
      group
        .setName("user")
        .setDescription("User management")
        .addSubcommand((sub) =>
          sub
            .setName("balance")
            .setDescription("Grant or deduct coins")
            .addUserOption((opt) => opt.setName("user").setDescription("Target user").setRequired(true))
            .addIntegerOption((opt) =>
              opt.setName("amount").setDescription("Amount (negative to deduct)").setRequired(true),
            ),
        )
        .addSubcommand((sub) =>
          sub
            .setName("reset")
            .setDescription("Reset a user's economy data")
            .addUserOption((opt) => opt.setName("user").setDescription("Target user").setRequired(true)),
        ),
    )
    .addSubcommand((sub) => sub.setName("stats").setDescription("Guild economy overview")),
  async execute(interaction: ChatInputCommandInteraction) {
    const guildId = requireGuild(interaction.guildId);
    const rawMember = interaction.member;
    const member =
      rawMember instanceof GuildMember
        ? rawMember
        : await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);

    if (!member || !(await isGuildAdmin(member))) {
      await interaction.reply({ embeds: [errorEmbed("You need Manage Server permission.")], ephemeral: true });
      return;
    }

    const group = interaction.options.getSubcommandGroup(false);
    const sub = interaction.options.getSubcommand();

    if (group === "economy") {
      await handleEconomy(interaction, guildId, sub);
    } else if (group === "store") {
      await handleStore(interaction, guildId, sub);
    } else if (group === "user") {
      await handleUser(interaction, guildId, sub);
    } else if (sub === "stats") {
      const { getGuildStats } = await import("../../modules/stats/stats.service.js");
      const stats = await getGuildStats(guildId);
      const { formatCoins } = await import("../../shared/formatters.js");
      await interaction.reply({
        embeds: [
          successEmbed("Guild Economy Stats").addFields(
            { name: "Users", value: String(stats.totalUsers), inline: true },
            { name: "Active Sessions", value: String(stats.activeSessions), inline: true },
            { name: "Store Items", value: String(stats.storeItemCount), inline: true },
            { name: "Total Balance", value: formatCoins(stats.totalBalance), inline: true },
            { name: "Total Earned", value: formatCoins(stats.totalEarned), inline: true },
            { name: "Total Spent", value: formatCoins(stats.totalSpent), inline: true },
            { name: "Earned (24h)", value: formatCoins(stats.earnedLast24h), inline: true },
          ),
        ],
        ephemeral: true,
      });
    }
  },
};

async function handleEconomy(
  interaction: ChatInputCommandInteraction,
  guildId: string,
  sub: string,
): Promise<void> {
  if (sub === "enable") {
    const enabled = interaction.options.getBoolean("enabled", true);
    await setEconomyEnabled(guildId, enabled);
    await interaction.reply({
      embeds: [successEmbed("Economy Updated", `Economy is now **${enabled ? "enabled" : "disabled"}**.`)],
      ephemeral: true,
    });
  } else if (sub === "rate") {
    const coins = interaction.options.getInteger("coins", true);
    await setCoinsPerMinute(guildId, coins);
    await interaction.reply({
      embeds: [successEmbed("Rate Updated", `Earning rate set to **${coins}** coins/minute.`)],
      ephemeral: true,
    });
  } else if (sub === "cap") {
    const amount = interaction.options.getInteger("amount", true);
    await setDailyEarnCap(guildId, amount);
    await interaction.reply({
      embeds: [successEmbed("Cap Updated", `Daily earn cap set to **${amount}** coins.`)],
      ephemeral: true,
    });
  } else if (sub === "exclude-channel") {
    const channel = interaction.options.getChannel("channel", true);
    await addExcludedChannel(guildId, channel.id);
    await interaction.reply({
      embeds: [successEmbed("Channel Excluded", `<#${channel.id}> will no longer earn coins.`)],
      ephemeral: true,
    });
  } else if (sub === "bonus-role") {
    const role = interaction.options.getRole("role", true);
    const multiplier = interaction.options.getNumber("multiplier", true);
    await setRoleBonus(guildId, role.id, multiplier);
    await interaction.reply({
      embeds: [successEmbed("Role Bonus Set", `<@&${role.id}> now has a **${multiplier}x** earning multiplier.`)],
      ephemeral: true,
    });
  }
}

async function handleStore(
  interaction: ChatInputCommandInteraction,
  guildId: string,
  sub: string,
): Promise<void> {
  const { createStoreItem, deactivateStoreItem, getStoreItemByName, updateStoreItem } = await import(
    "../../modules/store/store.service.js"
  );

  if (sub === "add") {
    const name = interaction.options.getString("name", true);
    const price = BigInt(interaction.options.getInteger("price", true));
    const type = interaction.options.getString("type", true) as
      | "role"
      | "temp_role"
      | "boost"
      | "cosmetic_title";

    const fulfillmentData: Record<string, unknown> = {};
    if (type === "role" || type === "temp_role") {
      const role = interaction.options.getRole("role");
      if (!role) {
        await interaction.reply({ embeds: [errorEmbed("Role is required for role items.")], ephemeral: true });
        return;
      }
      fulfillmentData.roleId = role.id;
      if (type === "temp_role") {
        fulfillmentData.durationHours = interaction.options.getInteger("duration_hours") ?? 24;
      }
    } else if (type === "boost") {
      fulfillmentData.boostMultiplier = interaction.options.getNumber("boost_multiplier") ?? 1.5;
      fulfillmentData.durationMinutes = interaction.options.getInteger("boost_minutes") ?? 120;
    } else if (type === "cosmetic_title") {
      fulfillmentData.title = interaction.options.getString("title") ?? name;
    }

    await createStoreItem({
      guildId,
      name,
      description: interaction.options.getString("description") ?? "",
      price,
      fulfillmentType: type,
      fulfillmentData,
      stock: interaction.options.getInteger("stock") ?? -1,
    });

    await interaction.reply({
      embeds: [successEmbed("Item Added", `Store item **${name}** created.`)],
      ephemeral: true,
    });
  } else if (sub === "edit") {
    const itemName = interaction.options.getString("item", true);
    const item = await getStoreItemByName(guildId, itemName, true);
    const price = interaction.options.getInteger("price");
    const stock = interaction.options.getInteger("stock");
    const active = interaction.options.getBoolean("active");

    await updateStoreItem(guildId, item.id, {
      ...(price !== null ? { price: BigInt(price) } : {}),
      ...(stock !== null ? { stock } : {}),
      ...(active !== null ? { isActive: active } : {}),
    });

    await interaction.reply({
      embeds: [successEmbed("Item Updated", `**${itemName}** has been updated.`)],
      ephemeral: true,
    });
  } else if (sub === "remove") {
    const itemName = interaction.options.getString("item", true);
    const item = await getStoreItemByName(guildId, itemName, true);
    await deactivateStoreItem(guildId, item.id);
    await interaction.reply({
      embeds: [successEmbed("Item Removed", `**${itemName}** has been deactivated.`)],
      ephemeral: true,
    });
  }
}

async function handleUser(
  interaction: ChatInputCommandInteraction,
  guildId: string,
  sub: string,
): Promise<void> {
  const { findOrCreateUser, adminAdjustBalance } = await import("../../modules/economy/economy.service.js");
  const { resetUserData } = await import("../../modules/stats/stats.service.js");
  const { formatCoins } = await import("../../shared/formatters.js");

  const target = interaction.options.getUser("user", true);

  if (sub === "balance") {
    const amount = BigInt(interaction.options.getInteger("amount", true));
    const user = await findOrCreateUser(target.id);
    const newBalance = await adminAdjustBalance(user.id, guildId, amount, interaction.user.id);
    await interaction.reply({
      embeds: [
        successEmbed(
          "Balance Adjusted",
          `Updated **${target.username}**'s balance to **${formatCoins(newBalance)}** coins.`,
        ),
      ],
      ephemeral: true,
    });
  } else if (sub === "reset") {
    const user = await findOrCreateUser(target.id);
    await resetUserData(user.id, guildId);
    await interaction.reply({
      embeds: [successEmbed("User Reset", `Economy data for **${target.username}** has been reset.`)],
      ephemeral: true,
    });
  }
}

registerCommand(command);
export default command;
