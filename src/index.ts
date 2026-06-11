import "dotenv/config";
import { getEnv } from "./config/env.js";
import { createApp, shutdown } from "./app.js";
import { prisma } from "./database/client.js";
import { logger } from "./shared/logger.js";

async function main(): Promise<void> {
  getEnv();

  await prisma.$connect();
  logger.info("Database connected");

  const client = await createApp();

  process.on("SIGINT", () => void gracefulShutdown(client));
  process.on("SIGTERM", () => void gracefulShutdown(client));

  await client.login(getEnv().DISCORD_TOKEN);
}

async function gracefulShutdown(client: Awaited<ReturnType<typeof createApp>>): Promise<void> {
  try {
    await shutdown(client);
    process.exit(0);
  } catch (error) {
    logger.error({ error }, "Error during shutdown");
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("ERROR REAL:", error);
  logger.error({ error }, "Fatal startup error");
  process.exit(1);
});