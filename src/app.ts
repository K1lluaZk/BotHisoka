import { Client } from "discord.js";
import { createClient } from "./discord/client.js";
import { registerReadyEvent } from "./discord/events/ready.js";
import { registerInteractionCreateEvent } from "./discord/events/interactionCreate.js";
import { registerVoiceStateUpdateEvent } from "./discord/events/voiceStateUpdate.js";
import { startJobs, stopJobs } from "./jobs/accrual.job.js";
import { closeAllActiveSessions } from "./modules/voice-tracker/voice-tracker.service.js";
import { disconnectDatabase } from "./database/client.js";
import { logger } from "./shared/logger.js";

import "./commands/utility/ping.js";
import "./commands/utility/help.js";
import "./commands/economy/balance.js";
import "./commands/economy/pay.js";
import "./commands/economy/transactions.js";
import "./commands/store/store.js";
import "./commands/stats/profile.js";
import "./commands/stats/rank.js";
import "./commands/admin/admin.js";

export async function createApp(): Promise<Client> {
  const client = createClient();

  registerReadyEvent(client);
  registerInteractionCreateEvent(client);
  registerVoiceStateUpdateEvent(client);

  client.once("ready", () => {
    startJobs(client);
  });

  return client;
}

export async function shutdown(client: Client): Promise<void> {
  logger.info("Shutting down...");
  stopJobs();
  await closeAllActiveSessions();
  client.destroy();
  await disconnectDatabase();
  logger.info("Shutdown complete");
}
