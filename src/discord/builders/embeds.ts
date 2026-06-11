import { APIEmbed, Colors, EmbedBuilder } from "discord.js";

export function successEmbed(title: string, description?: string): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(Colors.Green).setTitle(title);
  if (description) embed.setDescription(description);
  return embed;
}

export function errorEmbed(message: string): EmbedBuilder {
  return new EmbedBuilder().setColor(Colors.Red).setTitle("Error").setDescription(message);
}

export function infoEmbed(title: string, fields?: APIEmbed["fields"]): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(Colors.Blurple).setTitle(title);
  if (fields) embed.addFields(fields);
  return embed;
}

export function economyEmbed(title: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0xf1c40f).setTitle(title);
}
