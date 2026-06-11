import "dotenv/config";
import { deployCommands } from "../src/commands/index.js";
import { logger } from "../src/shared/logger.js";

import "../src/commands/utility/ping.js";
import "../src/commands/utility/help.js";
import "../src/commands/economy/balance.js";
import "../src/commands/economy/pay.js";
import "../src/commands/economy/transactions.js";
import "../src/commands/store/store.js";
import "../src/commands/stats/profile.js";
import "../src/commands/stats/rank.js";
import "../src/commands/admin/admin.js";

async function main(): Promise<void> {
  await deployCommands();
  logger.info("Command deployment finished");
}

main().catch((error) => {
  logger.error({ error }, "Command deployment failed");
  process.exit(1);
});
