import { GuildMember } from "discord.js";
import { prisma } from "../../../database/client.js";
import { ValidationError } from "../../../shared/errors.js";

export async function fulfillRole(member: GuildMember, roleId: string): Promise<void> {
  if (!roleId) {
    throw new ValidationError("Role ID is not configured for this item.");
  }

  const role = member.guild.roles.cache.get(roleId);
  if (!role) {
    throw new Error("Reward role not found in this server.");
  }

  const botMember = member.guild.members.me;
  if (!botMember || role.position >= botMember.roles.highest.position) {
    throw new Error("Bot cannot assign this role due to role hierarchy.");
  }

  if (!member.roles.cache.has(roleId)) {
    await member.roles.add(roleId);
  }
}

export async function fulfillTempRole(
  member: GuildMember,
  userId: string,
  guildId: string,
  roleId: string,
  durationHours: number,
): Promise<void> {
  await fulfillRole(member, roleId);

  const expiresAt = new Date(Date.now() + durationHours * 3600_000);

  await prisma.activeTempRole.create({
    data: { userId, guildId, roleId, expiresAt },
  });
}

export async function expireTempRoles(client: import("discord.js").Client): Promise<number> {
  const expired = await prisma.activeTempRole.findMany({
    where: { expiresAt: { lte: new Date() } },
    include: { user: true },
  });

  let count = 0;
  for (const entry of expired) {
    try {
      const guild = client.guilds.cache.get(entry.guildId);
      if (guild) {
        const member = await guild.members.fetch(entry.user.discordUserId).catch(() => null);
        if (member?.roles.cache.has(entry.roleId)) {
          await member.roles.remove(entry.roleId);
        }
      }
      await prisma.activeTempRole.delete({ where: { id: entry.id } });
      count++;
    } catch {
      // Will retry on next run
    }
  }

  return count;
}
