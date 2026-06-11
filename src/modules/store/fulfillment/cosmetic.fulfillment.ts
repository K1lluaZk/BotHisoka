import { prisma } from "../../../database/client.js";

export async function fulfillCosmeticTitle(
  userId: string,
  guildId: string,
  title: string,
  badge?: string,
): Promise<void> {
  await prisma.userCosmetic.upsert({
    where: { userId_guildId: { userId, guildId } },
    create: { userId, guildId, title, badge },
    update: { title, badge: badge ?? undefined },
  });
}
