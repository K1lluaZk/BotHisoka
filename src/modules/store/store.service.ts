import { Prisma } from "@prisma/client";
import { FulfillmentType } from "@prisma/client";
import { GuildMember } from "discord.js";
import { prisma } from "../../database/client.js";
import { BotError, NotFoundError, ValidationError } from "../../shared/errors.js";
import { fulfillBoost } from "./fulfillment/boost.fulfillment.js";
import { fulfillCosmeticTitle } from "./fulfillment/cosmetic.fulfillment.js";
import { fulfillRole, fulfillTempRole } from "./fulfillment/role.fulfillment.js";

export async function listStoreItems(guildId: string) {
  return prisma.storeItem.findMany({
    where: { guildId, isActive: true },
    orderBy: { price: "asc" },
  });
}

export async function getStoreItem(guildId: string, itemId: string) {
  const item = await prisma.storeItem.findFirst({
    where: { id: itemId, guildId },
  });
  if (!item) {
    throw new NotFoundError("Store item");
  }
  return item;
}

export async function getStoreItemByName(guildId: string, name: string, includeInactive = false) {
  const item = await prisma.storeItem.findFirst({
    where: {
      guildId,
      name: { equals: name, mode: "insensitive" },
      ...(includeInactive ? {} : { isActive: true }),
    },
  });
  if (!item) {
    throw new NotFoundError("Store item");
  }
  return item;
}

export interface CreateStoreItemParams {
  guildId: string;
  name: string;
  description?: string;
  price: bigint;
  fulfillmentType: FulfillmentType;
  fulfillmentData: Record<string, unknown>;
  stock?: number;
  maxPerUser?: number;
  cooldownMinutes?: number;
}

export async function createStoreItem(params: CreateStoreItemParams) {
  return prisma.storeItem.create({
    data: {
      guildId: params.guildId,
      name: params.name,
      description: params.description ?? "",
      price: params.price,
      fulfillmentType: params.fulfillmentType,
      fulfillmentData: params.fulfillmentData as Prisma.InputJsonValue,
      stock: params.stock ?? -1,
      maxPerUser: params.maxPerUser ?? -1,
      cooldownMinutes: params.cooldownMinutes ?? 0,
    },
  });
}

export async function updateStoreItem(
  guildId: string,
  itemId: string,
  data: Partial<{
    name: string;
    description: string;
    price: bigint;
    stock: number;
    isActive: boolean;
    cooldownMinutes: number;
  }>,
) {
  await getStoreItem(guildId, itemId);
  return prisma.storeItem.update({
    where: { id: itemId },
    data,
  });
}

export async function deactivateStoreItem(guildId: string, itemId: string) {
  return updateStoreItem(guildId, itemId, { isActive: false });
}

async function validatePurchase(userId: string, guildId: string, itemId: string) {
  const item = await getStoreItem(guildId, itemId);

  if (!item.isActive) {
    throw new ValidationError("This item is no longer available.");
  }

  if (item.stock === 0) {
    throw new ValidationError("This item is out of stock.");
  }

  if (item.maxPerUser > 0) {
    const purchaseCount = await prisma.purchase.count({
      where: { userId, storeItemId: item.id },
    });
    if (purchaseCount >= item.maxPerUser) {
      throw new ValidationError("You have reached the purchase limit for this item.");
    }
  }

  if (item.cooldownMinutes > 0) {
    const lastPurchase = await prisma.purchase.findFirst({
      where: { userId, storeItemId: item.id },
      orderBy: { purchasedAt: "desc" },
    });
    if (lastPurchase) {
      const cooldownEnd = new Date(
        lastPurchase.purchasedAt.getTime() + item.cooldownMinutes * 60_000,
      );
      if (cooldownEnd > new Date()) {
        throw new ValidationError(
          `You must wait before purchasing this item again.`,
        );
      }
    }
  }

  return item;
}

export async function purchaseItem(
  userId: string,
  guildId: string,
  itemId: string,
  member: GuildMember,
): Promise<{ itemName: string; newBalance: bigint }> {
  const item = await validatePurchase(userId, guildId, itemId);

  const wallet = await prisma.wallet.findUnique({
    where: { userId_guildId: { userId, guildId } },
  });

  if (!wallet || wallet.balance < item.price) {
    throw new ValidationError("You don't have enough coins.");
  }

  let purchaseId: string;

  try {
    purchaseId = await prisma.$transaction(async (tx) => {
      const currentWallet = await tx.wallet.findUnique({
        where: { userId_guildId: { userId, guildId } },
      });

      if (!currentWallet || currentWallet.balance < item.price) {
        throw new ValidationError("You don't have enough coins.");
      }

      if (item.stock > 0) {
        const updated = await tx.storeItem.updateMany({
          where: { id: item.id, stock: { gt: 0 } },
          data: { stock: { decrement: 1 } },
        });
        if (updated.count === 0) {
          throw new ValidationError("This item is out of stock.");
        }
      }

      await tx.wallet.update({
        where: { id: currentWallet.id },
        data: {
          balance: { decrement: item.price },
          totalSpent: { increment: item.price },
        },
      });

      const purchase = await tx.purchase.create({
        data: {
          userId,
          guildId,
          storeItemId: item.id,
          pricePaid: item.price,
        },
      });

      await tx.transaction.create({
        data: {
          userId,
          guildId,
          type: "spend",
          amount: item.price,
          referenceId: purchase.id,
          description: `Purchased: ${item.name}`,
        },
      });

      return purchase.id;
    });
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    throw error;
  }

  try {
    await fulfillItem(item.fulfillmentType, item.fulfillmentData, member, userId, guildId);
  } catch (error) {
    await refundPurchase(userId, guildId, item.id, purchaseId, item.price, item.name);
    const message = error instanceof Error ? error.message : "Unknown fulfillment error";
    throw new BotError(message, `Purchase failed during fulfillment: ${message}. Your coins have been refunded.`);
  }

  const newBalance = await prisma.wallet.findUnique({
    where: { userId_guildId: { userId, guildId } },
    select: { balance: true },
  });

  return { itemName: item.name, newBalance: newBalance?.balance ?? 0n };
}

async function fulfillItem(
  type: FulfillmentType,
  data: unknown,
  member: GuildMember,
  userId: string,
  guildId: string,
): Promise<void> {
  const payload = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

  switch (type) {
    case "role":
      await fulfillRole(member, payload.roleId as string);
      break;
    case "temp_role":
      await fulfillTempRole(member, userId, guildId, payload.roleId as string, payload.durationHours as number);
      break;
    case "boost":
      await fulfillBoost(userId, guildId, payload.boostMultiplier as number, payload.durationMinutes as number);
      break;
    case "cosmetic_title":
      await fulfillCosmeticTitle(userId, guildId, payload.title as string, payload.badge as string | undefined);
      break;
    default:
      throw new Error(`Unknown fulfillment type: ${type}`);
  }
}

async function refundPurchase(
  userId: string,
  guildId: string,
  itemId: string,
  purchaseId: string,
  amount: bigint,
  itemName: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.purchase.delete({ where: { id: purchaseId } });

    const item = await tx.storeItem.findUnique({ where: { id: itemId } });
    if (item && item.stock >= 0) {
      await tx.storeItem.update({
        where: { id: itemId },
        data: { stock: { increment: 1 } },
      });
    }

    await tx.wallet.update({
      where: { userId_guildId: { userId, guildId } },
      data: {
        balance: { increment: amount },
        totalSpent: { decrement: amount },
      },
    });

    await tx.transaction.create({
      data: {
        userId,
        guildId,
        type: "refund",
        amount,
        referenceId: purchaseId,
        description: `Refund: ${itemName}`,
      },
    });
  });
}

export async function getUserInventory(userId: string, guildId: string) {
  const [boosts, cosmetics, tempRoles, recentPurchases] = await Promise.all([
    prisma.userBoost.findMany({
      where: { userId, guildId, expiresAt: { gt: new Date() } },
      orderBy: { expiresAt: "asc" },
    }),
    prisma.userCosmetic.findUnique({ where: { userId_guildId: { userId, guildId } } }),
    prisma.activeTempRole.findMany({
      where: { userId, guildId, expiresAt: { gt: new Date() } },
    }),
    prisma.purchase.findMany({
      where: { userId, guildId },
      orderBy: { purchasedAt: "desc" },
      take: 5,
      include: { storeItem: true },
    }),
  ]);

  return { boosts, cosmetics, tempRoles, recentPurchases };
}
