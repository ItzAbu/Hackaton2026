import { useState } from "react";
import { PublicPage } from "../company/landing/PublicPage";
import { Link } from "../company/router";
import { usePageLang } from "../lang";
import { LESSONS } from "./lessons";
import { loadLesson } from "./load";
import { clearProgress, isDue, isSaved, LAST, NOT_STARTED, readProgress, STEPS } from "./progress";
import { dayText, TEXTS } from "./texts";
import "./learn.css";

export function LearnPage({ now = () => new Date() }: { now?: () => Date }) {
  const [lang] = usePageLang();
  const t = TEXTS[lang];
  const [progress, setProgress] = useState(readProgress);
  const [cleared, setCleared] = useState(false);
  const rows = Object.keys(LESSONS).map((id) => {
    const p = progress[id] ?? NOT_STARTED, due = isDue(p, now()), over = p.step === LAST;
    return {
      id, p, due, over, lesson: loadLesson(id, lang),
      state: due ? t.reviewDue : p.next ? t.reviewOn(dayText(p.next, lang)) : over ? t.allDone : p.step ? t.reached(t.step[STEPS[p.step]]) : t.notStarted,
      action: due ? t.doReview : over ? t.again : p.step ? t.resume : t.start,
    };
  });
  // un solo pulsante pieno: prima il ripasso, poi la lezione aperta, poi una nuova
  const open = rows.filter((r) => r.lesson);
  const main = (open.find((r) => r.due) ?? open.find((r) => !r.over && r.p.step) ?? open.find((r) => !r.over))?.id;

  return (
    <PublicPage title={t.title}>
      <div className="ln">
        <p className="ln-intro">{t.intro} <strong>{t.free}</strong></p>
        <p className="co-notice">{t.trial}</p>
        {rows.map(({ id, p, over, lesson, state, action }) => (
          <section key={id} className="ln-lesson" aria-labelledby={lesson ? `ln-${id}` : undefined}>
            {lesson ? (
              <>
                <h2 id={`ln-${id}`}>{lesson.title}</h2>
                <p>{lesson.summary}</p>
                <p><strong>{t.goal}:</strong> {lesson.goal}</p>
                <ol className="ln-steps ln-small" aria-hidden="true">
                  {STEPS.map((s, i) => <li key={s} className={i < p.step ? "is-done" : undefined}><div><span className={`gm-node${over || i < p.step ? " is-done" : ""}`} /></div></li>)}
                </ol>
                <p>{state}</p>
                <div className="ln-actions">
                  <Link to={`/impara/${id}`} className={`co-btn${id === main ? " co-btn-primary" : ""}`}>{action}<span className="co-sr">: {lesson.title}</span></Link>
                  {!over && <span>{t.minutes(lesson.minutes)}</span>}
                </div>
              </>
            ) : <p className="co-alert co-alert-err" role="alert">{t.lessonFailed}</p>}
          </section>
        ))}
        <div className="ln-notes">
          <p>{t.safety}</p>
          <h2>{t.progress}</h2>
          <p>{t.stored}{!isSaved() && ` ${t.unsaved}`}</p>
          {Object.keys(progress).length > 0 && (
            <button type="button" className="co-btn" onClick={() => {
              if (!window.confirm(t.clearAsk)) return;
              clearProgress();
              setProgress({});
              setCleared(true);
            }}>{t.clear}</button>
          )}
          <p role="status">{cleared && t.cleared}</p>
        </div>
      </div>
    </PublicPage>
  );
}
