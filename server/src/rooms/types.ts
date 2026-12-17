export type PuzzleType = "choice" | "code-fix" | "sequence" | "numeric" | "match";

export type Solution =
  | { optionId: string }
  | { line: number; text?: string }
  | { order: string[] }
  | { value: number; tolerance: number }
  | { pairs: [string, string][] };

export interface Puzzle {
  id: string;
  level: number;
  type: PuzzleType;
  skill: string;
  title: string;
  prompt: string;
  data: Record<string, unknown>;
  hints: string[];
  solution: Solution;
  expectedSec: number;
  points: number;
}

export interface SceneProp {
  id: string;
  type: string;
  position: [number, number, number];
  puzzleId?: string;
  locked?: boolean;
}

export interface Room {
  id: string;
  role: string;
  title: string;
  timeLimitSec: number;
  skills: string[];
  scene: { layout: string; props: SceneProp[] };
  puzzles: Puzzle[];
}
