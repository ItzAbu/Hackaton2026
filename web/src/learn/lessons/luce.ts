import type { LessonFactory } from "../types";

// Segnaposto: la lezione vera la scrive chi ha in carico questo file.
export const luce: LessonFactory = () => { throw new Error("Lezione non ancora scritta: luce"); };
