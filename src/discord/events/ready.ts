import { Client } from "discord.js";
import { logger } from "../../shared/logger.js";
import { reconcileOrphanedSessions } from "../../modules/voice-tracker/voice-tracker.service.js";

export function registerReadyEvent(client: Client): void {
  client.once("ready", async (readyClient) => {
    logger.info(
      { user: readyClient.user.tag, guilds: readyClient.guilds.cache.size },
      "Bot is ready",
    );

    try {
      await reconcileOrphanedSessions(client);
      logger.info("Orphaned voice sessions reconciled");
    } catch (error) {
      logger.error({ error }, "Failed to reconcile orphaned sessions");
    }
  });
}
