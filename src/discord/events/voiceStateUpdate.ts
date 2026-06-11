import { Client, VoiceState } from "discord.js";
import { handleVoiceStateUpdate } from "../../modules/voice-tracker/voice-tracker.service.js";
import { logger } from "../../shared/logger.js";

export function registerVoiceStateUpdateEvent(client: Client): void {
  client.on("voiceStateUpdate", async (oldState: VoiceState, newState: VoiceState) => {
    try {
      await handleVoiceStateUpdate(client, oldState, newState);
    } catch (error) {
      logger.error({ error, userId: newState.id }, "Voice state update failed");
    }
  });
}
