import { skillName } from "./format";
import { SCORE_RULES, SKILLS_NOTE, explainScore, puzzleFacts } from "./scoreReasons";
import type { CandidateDetail } from "./types";
import { Progress } from "./ui";

export function ScoreExplanation({ data }: { data: CandidateDetail }) {
  const skills = explainScore(data);
  return (
    <section aria-labelledby="co-h-why">
      <h2 className="co-h2" id="co-h-why">Perché questo punteggio</h2>
      {!skills ? (
        <p className="co-muted">La partita non è conclusa: la spiegazione sarà disponibile alla chiusura.</p>
      ) : (
        <>
          <ul className="co-bullets">{SCORE_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="co-caption">Punti per competenza. {SKILLS_NOTE}</p>
          <div className="co-why-list">
            {skills.map((s) => (
              <div key={s.skill} className="co-why">
                <div>
                  <h3>{skillName(s.skill)}</h3>
                  <Progress value={s.score} max={s.max} label={`Punti in ${skillName(s.skill)}`} />
                  <p className="co-caption">{s.score}/{s.max} punti</p>
                </div>
                {s.puzzles.length === 0 ? (
                  <p className="co-muted">Dettaglio degli enigmi non disponibile.</p>
                ) : (
                  <ul>
                    {s.puzzles.map((p) => (
                      <li key={p.puzzleId}>
                        <strong>{p.title}</strong>: {p.points} punti su {p.maxPoints} ({puzzleFacts(p)})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <p className="co-notice co-top" role="note">
        I punti descrivono le risposte date nella prova, non la persona. Il punteggio è un supporto, decide una persona.
      </p>
    </section>
  );
}
