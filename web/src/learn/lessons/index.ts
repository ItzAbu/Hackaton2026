import type { LessonFactory } from "../types";
import { luce } from "./luce";
import { rete } from "./rete";

/** id nell'indirizzo (/impara/<id>) -> lezione */
export const LESSONS: Record<string, LessonFactory> = { luce, rete };
