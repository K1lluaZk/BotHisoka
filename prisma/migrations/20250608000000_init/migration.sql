-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "VoiceSessionStatus" AS ENUM ('active', 'paused', 'closed');
CREATE TYPE "TransactionType" AS ENUM ('earn', 'spend', 'admin_grant', 'admin_deduct', 'refund', 'transfer_out', 'transfer_in');
CREATE TYPE "FulfillmentType" AS ENUM ('role', 'temp_role', 'boost', 'cosmetic_title');

-- CreateTable
CREATE TABLE "GuildConfig" (
    "guildId" TEXT NOT NULL,
    "economyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "coinsPerMinute" INTEGER NOT NULL DEFAULT 1,
    "tickIntervalSeconds" INTEGER NOT NULL DEFAULT 60,
    "dailyEarnCap" INTEGER NOT NULL DEFAULT 500,
    "minHumansInChannel" INTEGER NOT NULL DEFAULT 1,
    "soloChannelMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "pauseOnMuteDeafen" BOOLEAN NOT NULL DEFAULT true,
    "afkChannelId" TEXT,
    "excludedChannelIds" JSONB NOT NULL DEFAULT '[]',
    "excludedCategoryIds" JSONB NOT NULL DEFAULT '[]',
    "roleBonuses" JSONB NOT NULL DEFAULT '{}',
    "adminRoleId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuildConfig_pkey" PRIMARY KEY ("guildId")
);

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "discordUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,
    "totalEarned" BIGINT NOT NULL DEFAULT 0,
    "totalSpent" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VoiceSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "status" "VoiceSessionStatus" NOT NULL DEFAULT 'active',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAccruedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "secondsEarned" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VoiceSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "referenceId" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StoreItem" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "price" BIGINT NOT NULL,
    "fulfillmentType" "FulfillmentType" NOT NULL,
    "fulfillmentData" JSONB NOT NULL DEFAULT '{}',
    "stock" INTEGER NOT NULL DEFAULT -1,
    "maxPerUser" INTEGER NOT NULL DEFAULT -1,
    "cooldownMinutes" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "storeItemId" TEXT NOT NULL,
    "pricePaid" BIGINT NOT NULL,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserStats" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "totalVoiceSeconds" INTEGER NOT NULL DEFAULT 0,
    "dailyVoiceSeconds" INTEGER NOT NULL DEFAULT 0,
    "dailyEarned" BIGINT NOT NULL DEFAULT 0,
    "weeklyEarned" BIGINT NOT NULL DEFAULT 0,
    "statsDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserStats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserBoost" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "boostMultiplier" DOUBLE PRECISION NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBoost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserCosmetic" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "title" TEXT,
    "badge" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserCosmetic_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ActiveTempRole" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActiveTempRole_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_discordUserId_key" ON "User"("discordUserId");
CREATE UNIQUE INDEX "Wallet_userId_guildId_key" ON "Wallet"("userId", "guildId");
CREATE INDEX "Wallet_guildId_balance_idx" ON "Wallet"("guildId", "balance" DESC);
CREATE INDEX "VoiceSession_guildId_status_lastAccruedAt_idx" ON "VoiceSession"("guildId", "status", "lastAccruedAt");
CREATE INDEX "VoiceSession_userId_guildId_status_idx" ON "VoiceSession"("userId", "guildId", "status");
CREATE INDEX "Transaction_userId_guildId_createdAt_idx" ON "Transaction"("userId", "guildId", "createdAt" DESC);
CREATE INDEX "Transaction_guildId_createdAt_idx" ON "Transaction"("guildId", "createdAt" DESC);
CREATE INDEX "StoreItem_guildId_isActive_idx" ON "StoreItem"("guildId", "isActive");
CREATE UNIQUE INDEX "StoreItem_guildId_name_key" ON "StoreItem"("guildId", "name");
CREATE INDEX "Purchase_userId_guildId_purchasedAt_idx" ON "Purchase"("userId", "guildId", "purchasedAt" DESC);
CREATE INDEX "Purchase_userId_storeItemId_idx" ON "Purchase"("userId", "storeItemId");
CREATE UNIQUE INDEX "UserStats_userId_guildId_key" ON "UserStats"("userId", "guildId");
CREATE INDEX "UserStats_guildId_totalVoiceSeconds_idx" ON "UserStats"("guildId", "totalVoiceSeconds" DESC);
CREATE INDEX "UserStats_guildId_dailyEarned_idx" ON "UserStats"("guildId", "dailyEarned" DESC);
CREATE INDEX "UserBoost_userId_guildId_expiresAt_idx" ON "UserBoost"("userId", "guildId", "expiresAt");
CREATE UNIQUE INDEX "UserCosmetic_userId_guildId_key" ON "UserCosmetic"("userId", "guildId");
CREATE INDEX "ActiveTempRole_expiresAt_idx" ON "ActiveTempRole"("expiresAt");
CREATE INDEX "ActiveTempRole_userId_guildId_idx" ON "ActiveTempRole"("userId", "guildId");

-- AddForeignKey
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VoiceSession" ADD CONSTRAINT "VoiceSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_storeItemId_fkey" FOREIGN KEY ("storeItemId") REFERENCES "StoreItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserStats" ADD CONSTRAINT "UserStats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserBoost" ADD CONSTRAINT "UserBoost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserCosmetic" ADD CONSTRAINT "UserCosmetic_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActiveTempRole" ADD CONSTRAINT "ActiveTempRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
