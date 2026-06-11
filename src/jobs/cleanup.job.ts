import { stopJobs } from "../jobs/accrual.job.js";
import { cleanupExpiredBoosts } from "../modules/store/fulfillment/boost.fulfillment.js";
import { expireTempRoles } from "../modules/store/fulfillment/role.fulfillment.js";
import { logger } from "../shared/logger.js";

export async function runCleanup(client: import("discord.js").Client): Promise<void> {
  const roles = await expireTempRoles(client);
  const boosts = await cleanupExpiredBoosts();
  logger.info({ roles, boosts }, "Manual cleanup completed");
}

export { stopJobs };
