export class BotError extends Error {
  constructor(
    message: string,
    public readonly userMessage: string,
  ) {
    super(message);
    this.name = "BotError";
  }
}

export class InsufficientFundsError extends BotError {
  constructor() {
    super("Insufficient funds", "You don't have enough coins for this action.");
    this.name = "InsufficientFundsError";
  }
}

export class NotFoundError extends BotError {
  constructor(resource: string) {
    super(`${resource} not found`, `${resource} was not found.`);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends BotError {
  constructor(message: string) {
    super(message, message);
    this.name = "ValidationError";
  }
}
