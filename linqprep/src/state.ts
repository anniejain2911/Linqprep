type SessionStage = "idle" | "got_jd" | "got_background";

export type UserSession = {
  stage: SessionStage;
  lastJobDescription?: string;
  lastBackground?: string;
};

const sessions = new Map<string, UserSession>();

export function getSession(userKey: string): UserSession {
  if (!sessions.has(userKey)) {
    sessions.set(userKey, { stage: "idle" });
  }
  return sessions.get(userKey)!;
}

export function updateSession(userKey: string, updates: Partial<UserSession>) {
  const current = getSession(userKey);
  sessions.set(userKey, { ...current, ...updates });
}