import cron from "node-cron";
import { Client } from "discord.js";
import { getEnv } from "../config/env.js";
import { logger } from "../shared/logger.js";
import { processActiveSessions } from "../modules/voice-tracker/voice-tracker.service.js";
import { expireTempRoles } from "../modules/store/fulfillment/role.fulfillment.js";
import { cleanupExpiredBoosts } from "../modules/store/fulfillment/boost.fulfillment.js";
import { resetDailyStats, resetWeeklyStats } from "../modules/stats/stats.service.js";

let accrualInterval: ReturnType<typeof setInterval> | null = null;

export function startJobs(client: Client): void {
  const tickSeconds = getEnv().ACCRUAL_TICK_SECONDS;

  accrualInterval = setInterval(async () => {
    const start = Date.now();
    try {
      const processed = await processActiveSessions(client);
      const elapsed = Date.now() - start;
      logger.debug({ processed, elapsedMs: elapsed }, "Accrual tick completed");
      if (elapsed > tickSeconds * 1000) {
        logger.warn({ elapsedMs: elapsed, tickSeconds }, "Accrual tick exceeded interval");
      }
    } catch (error) {
      logger.error({ error }, "Accrual job failed");
    }
  }, tickSeconds * 1000);

  cron.schedule("0 0 * * *", async () => {
    try {
      const count = await resetDailyStats();
      logger.info({ count }, "Daily stats reset");
    } catch (error) {
      logger.error({ error }, "Daily stats reset failed");
    }
  });

  cron.schedule("0 0 * * 1", async () => {
    try {
      const count = await resetWeeklyStats();
      logger.info({ count }, "Weekly stats reset");
    } catch (error) {
      logger.error({ error }, "Weekly stats reset failed");
    }
  });

  cron.schedule("*/5 * * * *", async () => {
    try {
      const roles = await expireTempRoles(client);
      const boosts = await cleanupExpiredBoosts();
      if (roles > 0 || boosts > 0) {
        logger.info({ roles, boosts }, "Expired rewards cleaned up");
      }
    } catch (error) {
      logger.error({ error }, "Reward cleanup failed");
    }
  });

  logger.info({ tickSeconds }, "Background jobs started");
}

export function stopJobs(): void {
  if (accrualInterval) {
    clearInterval(accrualInterval);
    accrualInterval = null;
  }
}
