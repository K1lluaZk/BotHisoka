import { prisma } from "../../../database/client.js";

export async function fulfillBoost(
  userId: string,
  guildId: string,
  boostMultiplier: number,
  durationMinutes: number,
): Promise<void> {
  const expiresAt = new Date(Date.now() + durationMinutes * 60_000);

  await prisma.userBoost.create({
    data: {
      userId,
      guildId,
      boostMultiplier,
      expiresAt,
    },
  });
}

export async function cleanupExpiredBoosts(): Promise<number> {
  const result = await prisma.userBoost.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
  return result.count;
}
