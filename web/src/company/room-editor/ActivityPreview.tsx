import { useState } from "react";
import { CalculatorInput, MultimeterInput, PanelInput, WiringInput } from "../../game/puzzles/practical";
import { ChoiceInput, MatchInput, SequenceInput } from "../../game/puzzles/types-components";
import type { Answer } from "../../types/api";
import "../../candidate/game.css";
import "../../game/puzzles/puzzles.css";
import { isRight, previewData, type PreviewData } from "./preview";
import type { Activity } from "./types";

/** Anteprima con gli stessi strumenti del gioco. Il pannello intero (PuzzlePanel) non si usa: è a tutto schermo e prende il focus. */
export function ActivityPreview({ activity }: { activity: Activity }) {
  const puzzle = previewData(activity);
  return (
    <section className="re-preview" aria-labelledby="re-preview-title">
      <h3 id="re-preview-title">Cosa vede il candidato</h3>
      <div className="re-sheet pz-root pz-body">
        <h4>{activity.title.trim() || "Titolo dell'attività"}</h4>
        <p className="pz-prompt">{activity.prompt.trim() || "Testo per il candidato"}</p>
        {/* gli strumenti tengono la risposta al loro interno: se cambiano le voci si riparte da capo */}
        <Tryout key={JSON.stringify(puzzle)} puzzle={puzzle} activity={activity} />
      </div>
      <p className="co-caption">L'esito serve a te per provare. In questa stanza il candidato saprà solo se la risposta è giusta, non qual è la soluzione.</p>
    </section>
  );
}

function Tryout({ puzzle, activity }: { puzzle: PreviewData; activity: Activity }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [tried, setTried] = useState(false);
  const common = { disabled: false, onPaste: () => {}, onAnswer: (a: Answer | null) => { setAnswer(a); setTried(false); } };
  const missing = "options" in activity ? activity.correct < 0 : "value" in activity && (activity.value === null || activity.tolerance < 0);
  return (
    <>
      {puzzle.type === "match" && (puzzle.data.view === "wiring" ? <WiringInput data={puzzle.data} {...common} /> : <MatchInput data={puzzle.data} ledger {...common} />)}
      {puzzle.type === "choice" && (puzzle.data.view === "panel" ? <PanelInput data={puzzle.data} {...common} /> : <ChoiceInput data={puzzle.data} documents={puzzle.data.view === "documents"} {...common} />)}
      {puzzle.type === "numeric" && (puzzle.data.view === "multimeter" ? <MultimeterInput data={puzzle.data} {...common} /> : <CalculatorInput data={puzzle.data} {...common} />)}
      {puzzle.type === "sequence" && <SequenceInput data={puzzle.data} {...common} />}
      <div className="re-try">
        <button type="button" className="co-btn co-btn-secondary" disabled={!answer} onClick={() => setTried(true)}>Prova la risposta</button>
        <p role="status">
          {tried && answer && (missing ? "Prima indica la risposta giusta nel modulo." : isRight(activity, answer) ? "Risposta giusta." : "Risposta sbagliata.")}
        </p>
      </div>
    </>
  );
}
