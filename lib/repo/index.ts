import { CloudRepository } from "./cloud";
import { LocalRepository } from "./local";
import type { Repository, Session, SyncStatus } from "./types";

export type { Repository, Session, SyncStatus };
export { CloudRepository, LocalRepository };

export const LOCAL_SESSION: Session = { userId: "local", mode: "local" };
export const GUEST_KEY = "if3t:v1:local";
export const GUEST_LEGACY = ["q:v1:local"];

export function createRepository(session: Session = LOCAL_SESSION): Repository {
  if (session.mode === "cloud") return new CloudRepository(session.userId);
  return new LocalRepository(GUEST_KEY, GUEST_LEGACY);
}
