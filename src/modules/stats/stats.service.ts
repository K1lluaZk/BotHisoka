import { prisma } from "../../database/client.js";

export async function getOrCreateUserStats(userId: string, guildId: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return prisma.userStats.upsert({
    where: { userId_guildId: { userId, guildId } },
    create: { userId, guildId, statsDate: today },
    update: {},
  });
}

export async function updateVoiceStats(
  userId: string,
  guildId: string,
  seconds: number,
  earned?: bigint,
): Promise<void> {
  await getOrCreateUserStats(userId, guildId);

  await prisma.userStats.update({
    where: { userId_guildId: { userId, guildId } },
    data: {
      totalVoiceSeconds: { increment: seconds },
      dailyVoiceSeconds: { increment: seconds },
      dailyEarned: earned ? { increment: earned } : undefined,
      weeklyEarned: earned ? { increment: earned } : undefined,
    },
  });
}

export async function resetDailyStats(): Promise<number> {
  const result = await prisma.userStats.updateMany({
    data: {
      dailyVoiceSeconds: 0,
      dailyEarned: 0,
      statsDate: new Date(),
    },
  });
  return result.count;
}

export async function resetWeeklyStats(): Promise<number> {
  const result = await prisma.userStats.updateMany({
    data: { weeklyEarned: 0 },
  });
  return result.count;
}

export interface LeaderboardEntry {
  discordUserId: string;
  value: bigint | number;
  rank: number;
}

export async function getBalanceLeaderboard(
  guildId: string,
  limit: number,
): Promise<Array<{ discordUserId: string; balance: bigint; rank: number }>> {
  const wallets = await prisma.wallet.findMany({
    where: { guildId },
    orderBy: { balance: "desc" },
    take: limit,
    include: { user: true },
  });

  return wallets.map((w, i) => ({
    discordUserId: w.user.discordUserId,
    balance: w.balance,
    rank: i + 1,
  }));
}

export async function getVoiceLeaderboard(
  guildId: string,
  period: "daily" | "alltime",
  limit: number,
): Promise<Array<{ discordUserId: string; seconds: number; rank: number }>> {
  const orderField = period === "daily" ? "dailyVoiceSeconds" : "totalVoiceSeconds";

  const stats = await prisma.userStats.findMany({
    where: { guildId },
    orderBy: { [orderField]: "desc" },
    take: limit,
    include: { user: true },
  });

  return stats.map((s, i) => ({
    discordUserId: s.user.discordUserId,
    seconds: period === "daily" ? s.dailyVoiceSeconds : s.totalVoiceSeconds,
    rank: i + 1,
  }));
}

export async function getEarningsLeaderboard(
  guildId: string,
  period: "daily" | "weekly" | "alltime",
  limit: number,
): Promise<Array<{ discordUserId: string; earned: bigint; rank: number }>> {
  if (period === "alltime") {
    const wallets = await prisma.wallet.findMany({
      where: { guildId },
      orderBy: { totalEarned: "desc" },
      take: limit,
      include: { user: true },
    });
    return wallets.map((w, i) => ({
      discordUserId: w.user.discordUserId,
      earned: w.totalEarned,
      rank: i + 1,
    }));
  }

  const orderField = period === "daily" ? "dailyEarned" : "weeklyEarned";
  const stats = await prisma.userStats.findMany({
    where: { guildId },
    orderBy: { [orderField]: "desc" },
    take: limit,
    include: { user: true },
  });

  return stats.map((s, i) => ({
    discordUserId: s.user.discordUserId,
    earned: period === "daily" ? s.dailyEarned : s.weeklyEarned,
    rank: i + 1,
  }));
}

export async function getUserProfile(userId: string, guildId: string) {
  const [wallet, stats, cosmetic, activeSession] = await Promise.all([
    prisma.wallet.findUnique({ where: { userId_guildId: { userId, guildId } } }),
    prisma.userStats.findUnique({ where: { userId_guildId: { userId, guildId } } }),
    prisma.userCosmetic.findUnique({ where: { userId_guildId: { userId, guildId } } }),
    prisma.voiceSession.findFirst({
      where: { userId, guildId, status: { in: ["active", "paused"] } },
      orderBy: { startedAt: "desc" },
    }),
  ]);

  return {
    balance: wallet?.balance ?? 0n,
    totalEarned: wallet?.totalEarned ?? 0n,
    totalSpent: wallet?.totalSpent ?? 0n,
    totalVoiceSeconds: stats?.totalVoiceSeconds ?? 0,
    dailyVoiceSeconds: stats?.dailyVoiceSeconds ?? 0,
    dailyEarned: stats?.dailyEarned ?? 0n,
    title: cosmetic?.title ?? null,
    badge: cosmetic?.badge ?? null,
    sessionStatus: activeSession?.status ?? null,
  };
}

export async function getGuildStats(guildId: string) {
  const [walletAgg, activeSessions, storeItems, recentEarns] = await Promise.all([
    prisma.wallet.aggregate({
      where: { guildId },
      _sum: { balance: true, totalEarned: true, totalSpent: true },
      _count: true,
    }),
    prisma.voiceSession.count({ where: { guildId, status: "active" } }),
    prisma.storeItem.count({ where: { guildId, isActive: true } }),
    prisma.transaction.aggregate({
      where: { guildId, type: "earn", createdAt: { gte: new Date(Date.now() - 86400000) } },
      _sum: { amount: true },
    }),
  ]);

  return {
    totalUsers: walletAgg._count,
    totalBalance: walletAgg._sum.balance ?? 0n,
    totalEarned: walletAgg._sum.totalEarned ?? 0n,
    totalSpent: walletAgg._sum.totalSpent ?? 0n,
    activeSessions,
    storeItemCount: storeItems,
    earnedLast24h: recentEarns._sum.amount ?? 0n,
  };
}

export async function getUserTransactions(
  userId: string,
  guildId: string,
  page: number,
  pageSize: number,
) {
  const skip = (page - 1) * pageSize;
  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, guildId },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.transaction.count({ where: { userId, guildId } }),
  ]);

  return { transactions, total, pages: Math.ceil(total / pageSize) };
}

export async function resetUserData(userId: string, guildId: string): Promise<void> {
  await prisma.$transaction([
    prisma.wallet.deleteMany({ where: { userId, guildId } }),
    prisma.userStats.deleteMany({ where: { userId, guildId } }),
    prisma.voiceSession.deleteMany({ where: { userId, guildId } }),
    prisma.transaction.deleteMany({ where: { userId, guildId } }),
    prisma.purchase.deleteMany({ where: { userId, guildId } }),
    prisma.userBoost.deleteMany({ where: { userId, guildId } }),
    prisma.userCosmetic.deleteMany({ where: { userId, guildId } }),
    prisma.activeTempRole.deleteMany({ where: { userId, guildId } }),
  ]);
}
