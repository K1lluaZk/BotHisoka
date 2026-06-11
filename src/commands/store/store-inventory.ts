import { ChatInputCommandInteraction } from "discord.js";
import { infoEmbed } from "../../discord/builders/embeds.js";
import { findOrCreateUser } from "../../modules/economy/economy.service.js";
import { getUserInventory } from "../../modules/store/store.service.js";
import { requireGuild } from "../../shared/permissions.js";

export async function handleInventory(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = requireGuild(interaction.guildId);
  const user = await findOrCreateUser(interaction.user.id);
  const inventory = await getUserInventory(user.id, guildId);

  const lines: string[] = [];

  if (inventory.cosmetics?.title) {
    lines.push(`**Title:** ${inventory.cosmetics.title}`);
  }
  if (inventory.cosmetics?.badge) {
    lines.push(`**Badge:** ${inventory.cosmetics.badge}`);
  }

  for (const boost of inventory.boosts) {
    lines.push(`**Boost:** x${boost.boostMultiplier} until <t:${Math.floor(boost.expiresAt.getTime() / 1000)}:R>`);
  }

  for (const role of inventory.tempRoles) {
    lines.push(`**Temp Role:** <@&${role.roleId}> until <t:${Math.floor(role.expiresAt.getTime() / 1000)}:R>`);
  }

  for (const purchase of inventory.recentPurchases) {
    lines.push(`**Recent:** ${purchase.storeItem.name} (<t:${Math.floor(purchase.purchasedAt.getTime() / 1000)}:R>)`);
  }

  if (lines.length === 0) {
    await interaction.reply({ content: "Your inventory is empty.", ephemeral: true });
    return;
  }

  await interaction.reply({
    embeds: [infoEmbed("Your Inventory").setDescription(lines.join("\n"))],
    ephemeral: true,
  });
}
