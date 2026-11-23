import { EventEmitter } from "node:events";
import type { ChangeRecord } from "./types.js";

export const changeEmitter = new EventEmitter();

export type ChangeEvent = {
  userId: string;
  record: ChangeRecord;
};

export function emitChange(userId: string, record: ChangeRecord): void {
  changeEmitter.emit("change", { userId, record } satisfies ChangeEvent);
}
