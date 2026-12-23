import { skillName } from "../format";
import { Progress } from "../ui";
import { activitiesOf, estimatedMin } from "./draft";
import type { RoomDraft } from "./types";

/** Esito di una prova nell'anteprima. Vale per la bozza provata e resta solo nella pagina. */
export interface Trial { draft: RoomDraft; solved: number; total: number; sec: number }

const duration = (sec: number) => (sec < 60 ? `${sec} s` : `${Math.floor(sec / 60)} min ${sec % 60} s`);

export function TrialCard({ draft, trial, published }: { draft: RoomDraft; trial: Trial | null; published: boolean }) {
  const now = trial?.draft === draft ? trial : null;
  return (
    <section className="co-card" aria-labelledby="re-h-trial">
      <h3 id="re-h-trial">Collaudo</h3>
      {now && (
        <p className="co-top">
          {now.solved === 0
            ? "Hai aperto l'anteprima, ma non hai risolto nessuna attività."
            : <><strong>Attività risolte: {now.solved} di {now.total}</strong>, in {duration(now.sec)}. {now.solved === now.total ? "La stanza si può finire." : "Le altre non risultano provate."}</>}
        </p>
      )}
      {!now && !published && (
        <p className="co-alert co-top" id="re-untried">
          <strong>Questa versione non risulta provata.</strong> {trial && "La stanza è cambiata dopo l'ultima prova. "}Puoi pubblicarla lo stesso, ma il primo a scoprire un errore sarebbe un candidato.
        </p>
      )}
      {!now && published && <p className="co-top">La versione pubblicata non è stata provata da questa pagina.</p>}
      <p className="co-caption co-top">
        {now && now.solved > 0 && "Tu conosci già le risposte: un candidato ci mette di più. "}
        {estimatedMin(draft) > 0 && `Durata stimata: circa ${estimatedMin(draft)} minuti su ${draft.timeLimitMin}. `}
        L'esito del collaudo non viene salvato e sparisce quando esci da questa pagina.
      </p>
    </section>
  );
}

/** Quante attività misurano ogni competenza, dalla più coperta. */
export function SkillSpread({ draft }: { draft: RoomDraft }) {
  const count = new Map<string, number>();
  for (const { skill } of activitiesOf(draft)) if (skill) count.set(skill, (count.get(skill) ?? 0) + 1);
  if (count.size === 0) return null;
  const total = activitiesOf(draft).length;
  return (
    <>
      <h4>Competenze coperte</h4>
      <div className="co-skillbars">
        {[...count].sort((a, b) => b[1] - a[1]).map(([skill, n]) => (
          <div key={skill} className="co-skillrow">
            <span>{skillName(skill)}</span>
            <Progress value={n} max={total} label={`Attività di ${skillName(skill)}`} />
            <span>{n} su {total}</span>
          </div>
        ))}
      </div>
      {count.size === 1 && total > 1 && <p className="co-caption">Tutte le attività misurano la stessa competenza.</p>}
    </>
  );
}
