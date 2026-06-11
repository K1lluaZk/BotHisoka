import { VoiceSessionStatus } from "@prisma/client";
import { Client, VoiceState } from "discord.js";
import { prisma } from "../../database/client.js";
import { logger } from "../../shared/logger.js";
import {
  calculateAccrualAmount,
  creditWallet,
  findOrCreateUser,
  getActiveBoostMultiplier,
} from "../economy/economy.service.js";
import {
  countHumansInChannel,
  evaluateEligibility,
  getRoleMultiplier,
  loadGuildConfigForEligibility,
  statusFromEligibility,
} from "../anti-abuse/eligibility.service.js";
import { getRoleBonuses } from "../guild-config/guild-config.service.js";
import { updateVoiceStats } from "../stats/stats.service.js";

export async function handleVoiceStateUpdate(
  _client: Client,
  oldState: VoiceState,
  newState: VoiceState,
): Promise<void> {
  const guildId = newState.guild.id;
  const discordUserId = newState.id;

  if (newState.member?.user.bot) {
    return;
  }

  const user = await findOrCreateUser(discordUserId);
  await loadGuildConfigForEligibility(guildId);

  const wasInChannel = oldState.channelId !== null;
  const isInChannel = newState.channelId !== null;

  if (!wasInChannel && isInChannel) {
    await openSession(user.id, guildId, newState.channelId!, newState);
    return;
  }

  if (wasInChannel && !isInChannel) {
    await closeSession(user.id, guildId);
    return;
  }

  if (wasInChannel && isInChannel && oldState.channelId !== newState.channelId) {
    await updateSessionChannel(user.id, guildId, newState.channelId!, newState);
    return;
  }

  if (isInChannel) {
    await syncSessionStatus(user.id, guildId, newState);
  }
}

async function openSession(
  userId: string,
  guildId: string,
  channelId: string,
  voiceState: VoiceState,
): Promise<void> {
  await closeSession(userId, guildId);

  const config = await loadGuildConfigForEligibility(guildId);
  const humans = countHumansInChannel(voiceState);
  const eligibility = evaluateEligibility({ voiceState, config, humansInChannel: humans });
  const status = statusFromEligibility(eligibility);

  if (status === "closed") {
    return;
  }

  await prisma.voiceSession.create({
    data: {
      userId,
      guildId,
      channelId,
      status,
    },
  });

  logger.debug({ userId, guildId, channelId, status }, "Voice session opened");
}

async function closeSession(userId: string, guildId: string): Promise<void> {
  const session = await prisma.voiceSession.findFirst({
    where: { userId, guildId, status: { in: ["active", "paused"] } },
    orderBy: { startedAt: "desc" },
  });

  if (!session) {
    return;
  }

  const elapsed = Math.floor((Date.now() - session.lastAccruedAt.getTime()) / 1000);

  await prisma.voiceSession.update({
    where: { id: session.id },
    data: {
      status: "closed",
      endedAt: new Date(),
      secondsEarned: { increment: elapsed },
    },
  });

  await updateVoiceStats(userId, guildId, elapsed);

  logger.debug({ userId, guildId, sessionId: session.id }, "Voice session closed");
}

async function updateSessionChannel(
  userId: string,
  guildId: string,
  channelId: string,
  voiceState: VoiceState,
): Promise<void> {
  const session = await prisma.voiceSession.findFirst({
    where: { userId, guildId, status: { in: ["active", "paused"] } },
    orderBy: { startedAt: "desc" },
  });

  if (!session) {
    await openSession(userId, guildId, channelId, voiceState);
    return;
  }

  const config = await loadGuildConfigForEligibility(guildId);
  const humans = countHumansInChannel(voiceState);
  const eligibility = evaluateEligibility({ voiceState, config, humansInChannel: humans });
  const status = statusFromEligibility(eligibility);

  await prisma.voiceSession.update({
    where: { id: session.id },
    data: { channelId, status: status === "closed" ? "closed" : status, endedAt: status === "closed" ? new Date() : null },
  });

  if (status === "closed") {
    await updateVoiceStats(userId, guildId, 0);
  }
}

async function syncSessionStatus(
  userId: string,
  guildId: string,
  voiceState: VoiceState,
): Promise<void> {
  const session = await prisma.voiceSession.findFirst({
    where: { userId, guildId, status: { in: ["active", "paused"] } },
    orderBy: { startedAt: "desc" },
  });

  if (!session) {
    if (voiceState.channelId) {
      await openSession(userId, guildId, voiceState.channelId, voiceState);
    }
    return;
  }

  const config = await loadGuildConfigForEligibility(guildId);
  const humans = countHumansInChannel(voiceState);
  const eligibility = evaluateEligibility({ voiceState, config, humansInChannel: humans });
  const status = statusFromEligibility(eligibility);

  if (status === "closed") {
    await closeSession(userId, guildId);
    return;
  }

  if (session.status !== status) {
    await prisma.voiceSession.update({
      where: { id: session.id },
      data: { status },
    });
  }
}

export async function reconcileOrphanedSessions(client: Client): Promise<void> {
  const activeSessions = await prisma.voiceSession.findMany({
    where: { status: { in: ["active", "paused"] } },
    include: { user: true },
  });

  for (const session of activeSessions) {
    const guild = client.guilds.cache.get(session.guildId);
    const member = guild
      ? await guild.members.fetch(session.user.discordUserId).catch(() => null)
      : null;

    if (!member?.voice.channelId) {
      await prisma.voiceSession.update({
        where: { id: session.id },
        data: { status: "closed", endedAt: new Date() },
      });
      logger.info({ sessionId: session.id }, "Closed orphaned voice session");
    }
  }
}

export async function processActiveSessions(client: Client): Promise<number> {
  const sessions = await prisma.voiceSession.findMany({
    where: { status: "active" },
    include: { user: true },
  });

  let processed = 0;

  for (const session of sessions) {
    try {
      const config = await prisma.guildConfig.findUnique({ where: { guildId: session.guildId } });
      if (!config?.economyEnabled) continue;

      const guild = client.guilds.cache.get(session.guildId);
      if (!guild) continue;

      const member = await guild.members.fetch(session.user.discordUserId).catch(() => null);
      if (!member?.voice.channel) {
        await closeSession(session.userId, session.guildId);
        continue;
      }

      const voiceState = member.voice;
      const humans = countHumansInChannel(voiceState);
      const eligibility = evaluateEligibility({ voiceState, config, humansInChannel: humans });

      if (!eligibility.eligible) {
        const newStatus: VoiceSessionStatus = eligibility.shouldPause ? "paused" : "closed";
        await prisma.voiceSession.update({
          where: { id: session.id },
          data: {
            status: newStatus,
            endedAt: newStatus === "closed" ? new Date() : null,
          },
        });
        continue;
      }

      const stats = await prisma.userStats.findUnique({
        where: { userId_guildId: { userId: session.userId, guildId: session.guildId } },
      });

      const dailyEarned = stats?.dailyEarned ?? 0n;
      if (Number(dailyEarned) >= config.dailyEarnCap) {
        await prisma.voiceSession.update({
          where: { id: session.id },
          data: { status: "paused" },
        });
        continue;
      }

      const roleIds = member.roles.cache.map((r) => r.id);
      const roleMultiplier = getRoleMultiplier(roleIds, getRoleBonuses(config));
      const boostMultiplier = await getActiveBoostMultiplier(session.userId, session.guildId);

      let amount = calculateAccrualAmount(
        config.coinsPerMinute,
        config.tickIntervalSeconds,
        eligibility.channelMultiplier,
        roleMultiplier,
        boostMultiplier,
      );

      const remainingCap = BigInt(config.dailyEarnCap) - dailyEarned;
      if (amount > remainingCap) {
        amount = remainingCap;
      }

      if (amount <= 0n) continue;

      await creditWallet({
        userId: session.userId,
        guildId: session.guildId,
        amount,
        type: "earn",
        referenceId: session.id,
        description: "Voice channel accrual",
      });

      const tickSeconds = config.tickIntervalSeconds;
      await prisma.voiceSession.update({
        where: { id: session.id },
        data: {
          lastAccruedAt: new Date(),
          secondsEarned: { increment: tickSeconds },
        },
      });

      await updateVoiceStats(session.userId, session.guildId, tickSeconds, amount);

      processed++;
    } catch (error) {
      logger.error({ error, sessionId: session.id }, "Failed to process voice session accrual");
    }
  }

  return processed;
}

export async function closeAllActiveSessions(): Promise<void> {
  const sessions = await prisma.voiceSession.findMany({
    where: { status: { in: ["active", "paused"] } },
  });

  for (const session of sessions) {
    const elapsed = Math.floor((Date.now() - session.lastAccruedAt.getTime()) / 1000);
    await prisma.voiceSession.update({
      where: { id: session.id },
      data: {
        status: "closed",
        endedAt: new Date(),
        secondsEarned: { increment: elapsed },
      },
    });
    await updateVoiceStats(session.userId, session.guildId, elapsed);
  }
}
