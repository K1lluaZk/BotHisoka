import { describe, expect, it } from "vitest";
import { GuildConfig } from "@prisma/client";
import {
  evaluateEligibility,
  getRoleMultiplier,
  isChannelExcluded,
  statusFromEligibility,
} from "../../src/modules/anti-abuse/eligibility.service.js";

function makeConfig(overrides: Partial<GuildConfig> = {}): GuildConfig {
  return {
    guildId: "guild1",
    economyEnabled: true,
    coinsPerMinute: 1,
    tickIntervalSeconds: 60,
    dailyEarnCap: 500,
    minHumansInChannel: 1,
    soloChannelMultiplier: 0.5,
    pauseOnMuteDeafen: true,
    afkChannelId: "afk123",
    excludedChannelIds: ["excluded1"],
    excludedCategoryIds: [],
    roleBonuses: { role1: 1.5 },
    adminRoleId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeVoiceState(overrides: Record<string, unknown> = {}) {
  return {
    channel: {
      id: "channel1",
      parentId: null,
      members: {
        filter: (fn: (m: { user: { bot: boolean } }) => boolean) => ({
          size: [{ user: { bot: false } }, { user: { bot: false } }].filter(fn).length,
        }),
      },
    },
    selfMute: false,
    selfDeaf: false,
    member: { user: { bot: false }, roles: { cache: new Map() } },
    ...overrides,
  } as never;
}

describe("evaluateEligibility", () => {
  it("rejects when economy is disabled", () => {
    const result = evaluateEligibility({
      voiceState: makeVoiceState(),
      config: makeConfig({ economyEnabled: false }),
      humansInChannel: 2,
    });
    expect(result.eligible).toBe(false);
  });

  it("pauses in AFK channel", () => {
    const result = evaluateEligibility({
      voiceState: makeVoiceState({ channel: { id: "afk123", parentId: null, members: { filter: () => ({ size: 2 }) } } }),
      config: makeConfig(),
      humansInChannel: 2,
    });
    expect(result.eligible).toBe(false);
    expect(result.shouldPause).toBe(true);
  });

  it("rejects excluded channels", () => {
    const result = evaluateEligibility({
      voiceState: makeVoiceState({ channel: { id: "excluded1", parentId: null, members: { filter: () => ({ size: 2 }) } } }),
      config: makeConfig(),
      humansInChannel: 2,
    });
    expect(result.eligible).toBe(false);
  });

  it("pauses when muted and deafened", () => {
    const result = evaluateEligibility({
      voiceState: makeVoiceState({ selfMute: true, selfDeaf: true }),
      config: makeConfig(),
      humansInChannel: 2,
    });
    expect(result.shouldPause).toBe(true);
  });

  it("applies solo multiplier when alone", () => {
    const result = evaluateEligibility({
      voiceState: makeVoiceState(),
      config: makeConfig({ minHumansInChannel: 1 }),
      humansInChannel: 1,
    });
    expect(result.eligible).toBe(true);
    expect(result.channelMultiplier).toBe(0.5);
  });

  it("pauses when below minimum humans", () => {
    const result = evaluateEligibility({
      voiceState: makeVoiceState(),
      config: makeConfig({ minHumansInChannel: 2 }),
      humansInChannel: 1,
    });
    expect(result.eligible).toBe(false);
    expect(result.shouldPause).toBe(true);
  });
});

describe("getRoleMultiplier", () => {
  it("returns highest matching bonus", () => {
    expect(getRoleMultiplier(["role1", "role2"], { role1: 1.5, role2: 2.0 })).toBe(2.0);
  });

  it("returns 1 when no bonuses match", () => {
    expect(getRoleMultiplier(["other"], { role1: 1.5 })).toBe(1);
  });
});

describe("isChannelExcluded", () => {
  it("detects excluded channel", () => {
    expect(isChannelExcluded("excluded1", null, makeConfig())).toBe(true);
    expect(isChannelExcluded("channel1", null, makeConfig())).toBe(false);
  });
});

describe("statusFromEligibility", () => {
  it("maps eligible to active", () => {
    expect(statusFromEligibility({ eligible: true, shouldPause: false, channelMultiplier: 1 })).toBe("active");
  });

  it("maps pause to paused", () => {
    expect(statusFromEligibility({ eligible: false, shouldPause: true, channelMultiplier: 0 })).toBe("paused");
  });
});
