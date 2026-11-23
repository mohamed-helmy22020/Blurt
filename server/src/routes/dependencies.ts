import type { UserRepository, SessionRepository } from "../models/auth/repository.js";
import type { PasswordResetRepository } from "../models/auth/reset.js";
import type { ThoughtRepository } from "../models/thoughts/repository.js";
import type { ChangeRepository } from "../models/sync/repository.js";
import type { Mailer } from "../mail/mailer.js";

export type Repositories = {
  users: UserRepository;
  sessions: SessionRepository;
  thoughts: ThoughtRepository;
  changes: ChangeRepository;
  mailer?: Mailer | undefined;
  resets?: PasswordResetRepository | undefined;
};
