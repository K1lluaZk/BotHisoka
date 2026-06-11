import { TransactionType, User } from "@prisma/client";
import { prisma } from "../../database/client.js";
import { InsufficientFundsError } from "../../shared/errors.js";

export async function findOrCreateUser(discordUserId: string): Promise<User> {
  return prisma.user.upsert({
    where: { discordUserId },
    create: { discordUserId },
    update: {},
  });
}

export async function getOrCreateWallet(userId: string, guildId: string) {
  return prisma.wallet.upsert({
    where: { userId_guildId: { userId, guildId } },
    create: { userId, guildId },
    update: {},
  });
}

export async function getBalance(userId: string, guildId: string): Promise<bigint> {
  const wallet = await getOrCreateWallet(userId, guildId);
  return wallet.balance;
}

export interface CreditParams {
  userId: string;
  guildId: string;
  amount: bigint;
  type: TransactionType;
  referenceId?: string;
  description?: string;
}

export async function creditWallet(params: CreditParams): Promise<bigint> {
  const { userId, guildId, amount, type, referenceId, description } = params;
  if (amount <= 0n) {
    throw new Error("Credit amount must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.upsert({
      where: { userId_guildId: { userId, guildId } },
      create: { userId, guildId, balance: amount },
      update: {},
    });

    const updated = await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        balance: { increment: amount },
        totalEarned: type === "earn" || type === "transfer_in" ? { increment: amount } : undefined,
      },
    });

    await tx.transaction.create({
      data: { userId, guildId, type, amount, referenceId, description },
    });

    return updated.balance;
  });
}

export interface DebitParams {
  userId: string;
  guildId: string;
  amount: bigint;
  type: TransactionType;
  referenceId?: string;
  description?: string;
}

export async function debitWallet(params: DebitParams): Promise<bigint> {
  const { userId, guildId, amount, type, referenceId, description } = params;
  if (amount <= 0n) {
    throw new Error("Debit amount must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId_guildId: { userId, guildId } },
    });

    if (!wallet || wallet.balance < amount) {
      throw new InsufficientFundsError();
    }

    const updated = await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        balance: { decrement: amount },
        totalSpent: type === "spend" || type === "transfer_out" ? { increment: amount } : undefined,
      },
    });

    await tx.transaction.create({
      data: { userId, guildId, type, amount, referenceId, description },
    });

    return updated.balance;
  });
}

export async function adminAdjustBalance(
  userId: string,
  guildId: string,
  amount: bigint,
  moderatorId: string,
): Promise<bigint> {
  if (amount === 0n) {
    return getBalance(userId, guildId);
  }

  if (amount > 0n) {
    return creditWallet({
      userId,
      guildId,
      amount,
      type: "admin_grant",
      description: `Admin adjustment by ${moderatorId}`,
    });
  }

  return debitWallet({
    userId,
    guildId,
    amount: -amount,
    type: "admin_deduct",
    description: `Admin adjustment by ${moderatorId}`,
  });
}

export async function transferCoins(
  fromUserId: string,
  toUserId: string,
  guildId: string,
  amount: bigint,
): Promise<void> {
  if (amount <= 0n) {
    throw new Error("Transfer amount must be positive");
  }
  if (fromUserId === toUserId) {
    throw new Error("Cannot transfer to yourself");
  }

  await prisma.$transaction(async (tx) => {
    const fromWallet = await tx.wallet.findUnique({
      where: { userId_guildId: { userId: fromUserId, guildId } },
    });

    if (!fromWallet || fromWallet.balance < amount) {
      throw new InsufficientFundsError();
    }

    await tx.wallet.update({
      where: { id: fromWallet.id },
      data: {
        balance: { decrement: amount },
        totalSpent: { increment: amount },
      },
    });

    await tx.wallet.upsert({
      where: { userId_guildId: { userId: toUserId, guildId } },
      create: { userId: toUserId, guildId, balance: amount, totalEarned: amount },
      update: {
        balance: { increment: amount },
        totalEarned: { increment: amount },
      },
    });

    await tx.transaction.createMany({
      data: [
        {
          userId: fromUserId,
          guildId,
          type: "transfer_out",
          amount,
          description: `Transfer to user ${toUserId}`,
        },
        {
          userId: toUserId,
          guildId,
          type: "transfer_in",
          amount,
          description: `Transfer from user ${fromUserId}`,
        },
      ],
    });
  });
}

export function calculateAccrualAmount(
  coinsPerMinute: number,
  tickIntervalSeconds: number,
  channelMultiplier: number,
  roleMultiplier: number,
  boostMultiplier: number,
): bigint {
  const baseRate = coinsPerMinute / 60;
  const amount = baseRate * tickIntervalSeconds * channelMultiplier * roleMultiplier * boostMultiplier;
  return BigInt(Math.max(0, Math.floor(amount)));
}

export async function getActiveBoostMultiplier(userId: string, guildId: string): Promise<number> {
  const now = new Date();
  const boost = await prisma.userBoost.findFirst({
    where: { userId, guildId, expiresAt: { gt: now } },
    orderBy: { boostMultiplier: "desc" },
  });
  return boost?.boostMultiplier ?? 1;
}
