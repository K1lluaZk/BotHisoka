# BotHisoka

Discord voice economy bot built with TypeScript, Node.js, and Discord.js v14. Users earn coins for staying in voice channels, spend them in a configurable rewards store, and compete on leaderboards.

## Features

- **Voice economy** — Earn coins passively while in voice channels
- **Anti-abuse** — AFK channel exclusion, mute/deafen pause, solo channel penalty, daily caps
- **Rewards store** — Roles, temporary roles, coin boosts, profile titles
- **Leaderboards** — Balance, voice time, and earnings rankings
- **Admin commands** — Full guild configuration via slash commands (no web dashboard)

## Requirements

- Node.js 20+
- PostgreSQL 16
- Discord bot with `Guilds`, `GuildVoiceStates`, and `GuildMembers` intents

## Setup

1. Clone the repository and install dependencies:

```bash
npm install
```

2. Copy environment variables:

```bash
cp .env.example .env
```

3. Start PostgreSQL (Docker):

```bash
docker compose up -d
```

4. Run database migrations:

```bash
npm run db:generate
npm run db:push
```

5. Deploy slash commands:

```bash
npm run deploy-commands
```

6. Start the bot:

```bash
npm run dev
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DISCORD_TOKEN` | Bot token from Discord Developer Portal |
| `DISCORD_CLIENT_ID` | Application client ID |
| `DATABASE_URL` | PostgreSQL connection string |
| `NODE_ENV` | `development` or `production` |
| `LOG_LEVEL` | Pino log level (default: `info`) |
| `DEV_GUILD_ID` | Optional guild ID for dev command deployment |
| `ACCRUAL_TICK_SECONDS` | Coin accrual interval (default: `60`) |

## Discord Bot Permissions

Required bot permissions in each server:

- View Channels
- Send Messages
- Use Application Commands
- Manage Roles (if store sells roles)

Enable the **Server Members Intent** in the Discord Developer Portal.

## Commands

### Economy
- `/balance [user]` — View coin balance
- `/pay <user> <amount>` — Transfer coins
- `/transactions [page]` — Transaction history

### Store
- `/store list` — View store items
- `/store buy <item>` — Purchase an item
- `/store inventory` — Active rewards

### Stats
- `/profile [user]` — Profile and voice stats
- `/rank balance` — Balance leaderboard
- `/rank voice [period]` — Voice time leaderboard
- `/rank earnings [period]` — Earnings leaderboard

### Admin (Manage Server)
- `/admin economy enable|rate|cap|exclude-channel|bonus-role`
- `/admin store add|edit|remove`
- `/admin user balance|reset`
- `/admin stats`

### Utility
- `/help [topic]` — Command reference
- `/ping` — Latency and uptime

## Getting Started (Admin)

1. Invite the bot to your server with the required permissions.
2. Run `/admin economy enable enabled:true` to activate the economy.
3. Optionally configure rate and cap: `/admin economy rate coins:1`
4. Add store items: `/admin store add name:VIP price:1000 type:role role:@VIP`

## Anti-Abuse Configuration

| Setting | Default | Purpose |
|---------|---------|---------|
| Daily earn cap | 500 coins | Prevents infinite farming |
| Solo multiplier | 0.5x | Reduces earnings when alone |
| Min humans | 1 | Require minimum participants |
| Pause on mute+deafen | true | Pauses AFK sessions |
| Excluded channels | none | Admin-configurable blocklist |

## Deployment

### Railway / Fly.io / VPS

1. Set all environment variables in your hosting platform.
2. Provision a PostgreSQL database and set `DATABASE_URL`.
3. Run migrations: `npx prisma migrate deploy`
4. Deploy commands: `npm run deploy-commands` (omit `DEV_GUILD_ID` for global commands).
5. Start: `npm run build && npm start`

### Production checklist

- [ ] PostgreSQL provisioned and `DATABASE_URL` set
- [ ] `NODE_ENV=production`
- [ ] `DEV_GUILD_ID` unset (global command deploy)
- [ ] Server Members Intent enabled
- [ ] Bot role above reward roles in hierarchy
- [ ] Run `npm run deploy-commands` after command changes

## Development

```bash
npm run dev          # Start with hot reload
npm run typecheck    # TypeScript check
npm run lint         # ESLint
npm run test         # Run tests
```

## Project Structure

```
src/
├── commands/       # Slash command handlers
├── modules/        # Business logic services
├── discord/        # Client, events, embeds
├── jobs/           # Background accrual and cleanup
├── config/         # Environment and constants
├── database/       # Prisma client
└── shared/         # Utilities and errors
```

## License

MIT
