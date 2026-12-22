import { skillName } from "./format";
import { SCORE_RULES, explainScore, puzzleFacts } from "./scoreReasons";
import type { CandidateDetail } from "./types";
import { Progress } from "./ui";

export function ScoreExplanation({ data }: { data: CandidateDetail }) {
  const skills = explainScore(data);
  return (
    <section className="co-card" aria-labelledby="co-h-why">
      <h3 className="co-h2" id="co-h-why">Perché questo punteggio</h3>
      {!skills ? (
        <p className="co-muted">La partita non è conclusa: la spiegazione sarà disponibile alla chiusura.</p>
      ) : (
        <>
          <ul className="co-bullets">{SCORE_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
          <div className="co-stack co-top">
            {skills.map((s) => (
              <div key={s.skill}>
                <h4 className="co-skillrow co-room-title">
                  <span>{skillName(s.skill)}</span>
                  <Progress value={s.score} max={s.max} label={`Punti in ${skillName(s.skill)}`} />
                  <span className="co-caption">{s.score}/{s.max}</span>
                </h4>
                {s.puzzles.length === 0 ? (
                  <p className="co-muted">Dettaglio degli enigmi non disponibile.</p>
                ) : (
                  <ul className="co-bullets">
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
