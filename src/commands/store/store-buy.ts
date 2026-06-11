import { AutocompleteInteraction, ChatInputCommandInteraction } from "discord.js";
import { successEmbed, errorEmbed } from "../../discord/builders/embeds.js";
import { findOrCreateUser } from "../../modules/economy/economy.service.js";
import { getStoreItemByName, listStoreItems, purchaseItem } from "../../modules/store/store.service.js";
import { formatCoins } from "../../shared/formatters.js";
import { BotError } from "../../shared/errors.js";
import { requireGuild } from "../../shared/permissions.js";

export async function handleBuy(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = requireGuild(interaction.guildId);
  const itemName = interaction.options.getString("item", true);
    const member = interaction.guild?.members.cache.get(interaction.user.id)
      ?? (await interaction.guild?.members.fetch(interaction.user.id).catch(() => null));
    if (!member) {
      await interaction.reply({ content: "Could not resolve member.", ephemeral: true });
      return;
    }

    try {
      const user = await findOrCreateUser(interaction.user.id);
      const item = await getStoreItemByName(guildId, itemName);
      const result = await purchaseItem(user.id, guildId, item.id, member);

    await interaction.reply({
      embeds: [
        successEmbed(
          "Purchase Successful",
          `You bought **${result.itemName}** for **${formatCoins(item.price)}** coins.\nNew balance: **${formatCoins(result.newBalance)}** coins.`,
        ),
      ],
    });
  } catch (error) {
    const message = error instanceof BotError ? error.userMessage : "Purchase failed.";
    await interaction.reply({ embeds: [errorEmbed(message)], ephemeral: true });
  }
}

export async function handleStoreAutocomplete(interaction: AutocompleteInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) {
    await interaction.respond([]);
    return;
  }

  const focused = interaction.options.getFocused().toLowerCase();
  const items = await listStoreItems(guildId);
  const filtered = items
    .filter((item) => item.name.toLowerCase().includes(focused))
    .slice(0, 25)
    .map((item) => ({ name: item.name, value: item.name }));

  await interaction.respond(filtered);
}
