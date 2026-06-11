import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand, registerCommand } from "../index.js";
import { infoEmbed } from "../../discord/builders/embeds.js";
import { listStoreItems } from "../../modules/store/store.service.js";
import { formatCoins } from "../../shared/formatters.js";
import { requireGuild } from "../../shared/permissions.js";

const command: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("store")
    .setDescription("Rewards store")
    .addSubcommand((sub) => sub.setName("list").setDescription("View available store items"))
    .addSubcommand((sub) =>
      sub
        .setName("buy")
        .setDescription("Purchase a store item")
        .addStringOption((opt) =>
          opt.setName("item").setDescription("Item name").setRequired(true).setAutocomplete(true),
        ),
    )
    .addSubcommand((sub) => sub.setName("inventory").setDescription("View your active rewards")),
  async execute(interaction: ChatInputCommandInteraction) {
    const sub = interaction.options.getSubcommand();

    if (sub === "list") {
      await handleList(interaction);
    } else if (sub === "buy") {
      const { handleBuy } = await import("./store-buy.js");
      await handleBuy(interaction);
    } else if (sub === "inventory") {
      const { handleInventory } = await import("./store-inventory.js");
      await handleInventory(interaction);
    }
  },
};

async function handleList(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = requireGuild(interaction.guildId);
  const items = await listStoreItems(guildId);

  if (items.length === 0) {
    await interaction.reply({ content: "The store is empty.", ephemeral: true });
    return;
  }

  const lines = items.map((item) => {
    const stock = item.stock < 0 ? "∞" : String(item.stock);
    return `**${item.name}** — ${formatCoins(item.price)} coins | Stock: ${stock}\n${item.description || "_No description_"}`;
  });

  await interaction.reply({
    embeds: [infoEmbed("Rewards Store").setDescription(lines.join("\n\n"))],
  });
}

registerCommand(command);
export default command;
