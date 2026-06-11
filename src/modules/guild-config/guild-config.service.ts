import { GuildConfig } from "@prisma/client";
import { prisma } from "../../database/client.js";
import {
  DEFAULT_COINS_PER_MINUTE,
  DEFAULT_DAILY_EARN_CAP,
  DEFAULT_MIN_HUMANS_IN_CHANNEL,
  DEFAULT_SOLO_CHANNEL_MULTIPLIER,
  DEFAULT_TICK_INTERVAL_SECONDS,
} from "../../config/constants.js";
import { parseRoleBonuses, parseStringArray } from "../../shared/formatters.js";

export type GuildConfigData = GuildConfig;

export async function getOrCreateGuildConfig(guildId: string): Promise<GuildConfig> {
  return prisma.guildConfig.upsert({
    where: { guildId },
    create: {
      guildId,
      economyEnabled: false,
      coinsPerMinute: DEFAULT_COINS_PER_MINUTE,
      tickIntervalSeconds: DEFAULT_TICK_INTERVAL_SECONDS,
      dailyEarnCap: DEFAULT_DAILY_EARN_CAP,
      minHumansInChannel: DEFAULT_MIN_HUMANS_IN_CHANNEL,
      soloChannelMultiplier: DEFAULT_SOLO_CHANNEL_MULTIPLIER,
      excludedChannelIds: [],
      excludedCategoryIds: [],
      roleBonuses: {},
    },
    update: {},
  });
}

export async function setEconomyEnabled(guildId: string, enabled: boolean): Promise<GuildConfig> {
  await getOrCreateGuildConfig(guildId);
  return prisma.guildConfig.update({
    where: { guildId },
    data: { economyEnabled: enabled },
  });
}

export async function setCoinsPerMinute(guildId: string, rate: number): Promise<GuildConfig> {
  await getOrCreateGuildConfig(guildId);
  return prisma.guildConfig.update({
    where: { guildId },
    data: { coinsPerMinute: rate },
  });
}

export async function setDailyEarnCap(guildId: string, cap: number): Promise<GuildConfig> {
  await getOrCreateGuildConfig(guildId);
  return prisma.guildConfig.update({
    where: { guildId },
    data: { dailyEarnCap: cap },
  });
}

export async function addExcludedChannel(guildId: string, channelId: string): Promise<GuildConfig> {
  const config = await getOrCreateGuildConfig(guildId);
  const excluded = parseStringArray(config.excludedChannelIds);
  if (!excluded.includes(channelId)) {
    excluded.push(channelId);
  }
  return prisma.guildConfig.update({
    where: { guildId },
    data: { excludedChannelIds: excluded },
  });
}

export async function setRoleBonus(
  guildId: string,
  roleId: string,
  multiplier: number,
): Promise<GuildConfig> {
  const config = await getOrCreateGuildConfig(guildId);
  const bonuses = parseRoleBonuses(config.roleBonuses);
  bonuses[roleId] = multiplier;
  return prisma.guildConfig.update({
    where: { guildId },
    data: { roleBonuses: bonuses },
  });
}

export async function setAfkChannel(guildId: string, channelId: string | null): Promise<GuildConfig> {
  await getOrCreateGuildConfig(guildId);
  return prisma.guildConfig.update({
    where: { guildId },
    data: { afkChannelId: channelId },
  });
}

export function getRoleBonuses(config: GuildConfig): Record<string, number> {
  return parseRoleBonuses(config.roleBonuses);
}

export function getExcludedChannels(config: GuildConfig): string[] {
  return parseStringArray(config.excludedChannelIds);
}

export function getExcludedCategories(config: GuildConfig): string[] {
  return parseStringArray(config.excludedCategoryIds);
}
