import { GuildConfig, VoiceSessionStatus } from "@prisma/client";
import { VoiceState } from "discord.js";
import {
  getExcludedCategories,
  getExcludedChannels,
  getOrCreateGuildConfig,
} from "../guild-config/guild-config.service.js";

export interface EligibilityContext {
  voiceState: VoiceState;
  config: GuildConfig;
  humansInChannel: number;
}

export interface EligibilityResult {
  eligible: boolean;
  shouldPause: boolean;
  channelMultiplier: number;
  reason?: string;
}

export function countHumansInChannel(voiceState: VoiceState): number {
  const channel = voiceState.channel;
  if (!channel) return 0;

  return channel.members.filter((m) => !m.user.bot).size;
}

export function isChannelExcluded(
  channelId: string,
  parentId: string | null,
  config: GuildConfig,
): boolean {
  const excludedChannels = getExcludedChannels(config);
  const excludedCategories = getExcludedCategories(config);

  if (excludedChannels.includes(channelId)) {
    return true;
  }
  if (parentId && excludedCategories.includes(parentId)) {
    return true;
  }
  return false;
}

export function evaluateEligibility(ctx: EligibilityContext): EligibilityResult {
  const { voiceState, config, humansInChannel } = ctx;

  if (!config.economyEnabled) {
    return { eligible: false, shouldPause: false, channelMultiplier: 0, reason: "Economy disabled" };
  }

  const channel = voiceState.channel;
  if (!channel) {
    return { eligible: false, shouldPause: false, channelMultiplier: 0, reason: "Not in voice" };
  }

  if (config.afkChannelId && channel.id === config.afkChannelId) {
    return { eligible: false, shouldPause: true, channelMultiplier: 0, reason: "AFK channel" };
  }

  if (isChannelExcluded(channel.id, channel.parentId, config)) {
    return { eligible: false, shouldPause: false, channelMultiplier: 0, reason: "Excluded channel" };
  }

  const member = voiceState.member;
  if (member?.user.bot) {
    return { eligible: false, shouldPause: false, channelMultiplier: 0, reason: "Bot account" };
  }

  if (config.pauseOnMuteDeafen && voiceState.selfMute && voiceState.selfDeaf) {
    return { eligible: false, shouldPause: true, channelMultiplier: 0, reason: "Muted and deafened" };
  }

  let channelMultiplier = 1;

  if (humansInChannel < config.minHumansInChannel) {
    return {
      eligible: false,
      shouldPause: true,
      channelMultiplier: 0,
      reason: `Minimum ${config.minHumansInChannel} human(s) required`,
    };
  }

  if (humansInChannel === 1) {
    channelMultiplier = config.soloChannelMultiplier;
  }

  return { eligible: true, shouldPause: false, channelMultiplier };
}

export function getRoleMultiplier(
  roleIds: string[],
  roleBonuses: Record<string, number>,
): number {
  let maxMultiplier = 1;
  for (const roleId of roleIds) {
    const bonus = roleBonuses[roleId];
    if (bonus !== undefined && bonus > maxMultiplier) {
      maxMultiplier = bonus;
    }
  }
  return maxMultiplier;
}

export function statusFromEligibility(result: EligibilityResult): VoiceSessionStatus {
  if (result.eligible) {
    return "active";
  }
  if (result.shouldPause) {
    return "paused";
  }
  return "closed";
}

export async function loadGuildConfigForEligibility(guildId: string): Promise<GuildConfig> {
  return getOrCreateGuildConfig(guildId);
}
