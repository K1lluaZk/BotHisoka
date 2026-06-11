import { GuildMember, PermissionFlagsBits } from "discord.js";
import { prisma } from "../database/client.js";

export async function isGuildAdmin(member: GuildMember): Promise<boolean> {
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) {
    return true;
  }

  const config = await prisma.guildConfig.findUnique({
    where: { guildId: member.guild.id },
    select: { adminRoleId: true },
  });

  if (config?.adminRoleId && member.roles.cache.has(config.adminRoleId)) {
    return true;
  }

  return false;
}

export function requireGuild(interactionGuildId: string | null): string {
  if (!interactionGuildId) {
    throw new Error("This command can only be used in a server.");
  }
  return interactionGuildId;
}
