import { LocalRepository } from "./local";
import type { Repository, Session } from "./types";

export type { Repository, Session };

export const LOCAL_SESSION: Session = { userId: "local", mode: "local" };

/** Swap point for a cloud backend: return a repository scoped to session.userId. */
export function createRepository(session: Session = LOCAL_SESSION): Repository {
  return new LocalRepository(`if3t:v1:${session.userId}`, [`q:v1:${session.userId}`]);
}
