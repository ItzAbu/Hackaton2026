// Tipi della dashboard aziende, dal contratto docs/api-contract.md.

export type CandidateStatus = "invited" | "consented" | "playing" | "finished" | "expired";

export interface Company {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  company: Company;
}

export interface CreatedCandidate {
  id: string;
  name: string;
  email: string;
  status: CandidateStatus;
  inviteUrl: string;
  expiresAt: string;
}

export interface CandidateListItem {
  id: string;
  name: string;
  email: string;
  status: CandidateStatus;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationSec: number | null;
  solvedCount: number | null;
  totalPuzzles: number;
  score: { total: number; max: number } | null;
}

export interface SessionInfo {
  startedAt: string;
  finishedAt: string | null;
  durationSec: number | null;
  timeLimitSec: number;
  endReason: string | null;
  consentVersion: string;
  device: { class: string; screenBand: string; avgFps: number } | null;
}

export interface SkillScore {
  skill: string;
  score: number;
  max: number;
}

export interface PuzzleResult {
  puzzleId: string;
  title: string;
  level: number;
  type: string;
  skill: string;
  solved: boolean;
  timeMs: number | null;
  activeMs: number | null;
  attempts: number;
  wrongAttempts: number;
  answerChanges: number;
  hintsUsed: number;
  points: number;
  maxPoints: number;
}

export interface Metrics {
  accuracy: number | null;
  speedVsExpected: number | null;
  avgAttempts: number | null;
  hintsUsed: number;
  hintsAvailable: number;
  consistency: number | null;
  puzzleOrder: string[];
  exploration: { objectsInteracted: number; objectsTotal: number; areaCoverage: number };
  anomalies: { focusLostCount: number; focusLostMs: number; pasteCount: number; pasteChars: number };
}

export interface TimelineEntry {
  t: number;
  type: string;
  puzzleId?: string;
  correct?: boolean;
  attempt?: number;
  hintNumber?: number;
  durationMs?: number;
  chars?: number;
  reason?: string;
}

export interface CandidateDetail {
  candidate: { id: string; name: string; email: string; status: CandidateStatus; createdAt: string };
  session: SessionInfo | null;
  score: { total: number; max: number; bySkill: SkillScore[] } | null;
  puzzles: PuzzleResult[] | null;
  metrics: Metrics | null;
  timeline: TimelineEntry[] | null;
}
