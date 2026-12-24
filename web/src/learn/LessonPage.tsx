import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { PublicPage } from "../company/landing/PublicPage";
import { Link } from "../company/router";
import { PingBench } from "../game/puzzles/network/PingBench";
import { isEnglish, setEnglish } from "../game/text";
import { usePageLang, type Lang } from "../lang";
import { ExerciseStep, StillBoard } from "./ExerciseStep";
import { loadLesson } from "./load";
import { finish, isDue, LAST, NOT_STARTED, reach, readProgress, review, saveLesson, STEPS, type LessonProgress, type Step } from "./progress";
import { dayText, type LearnTexts, TEXTS } from "./texts";
import type { ExampleStep, Lesson, Quiz } from "./types";
import "./learn.css";

type StepProps = { t: LearnTexts; titleRef: Ref<HTMLHeadingElement>; onNext: () => void };

/** Domande d'ingresso: non contano per nulla, dicono solo se si può saltare l'esempio. */
function Entry({ quiz, t, titleRef, onNext, onSkip }: StepProps & { quiz: Quiz[]; onSkip: () => void }) {
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [state, setState] = useState<"open" | "missing" | "done">("open");
  const done = state === "done", all = quiz.every((q) => picked[q.id] === q.answer);
  return (
    <section>
      <h2 ref={titleRef} tabIndex={-1}>{t.step.entry}</h2>
      <p>{t.entryIntro}</p>
      {quiz.map((q) => (
        <fieldset key={q.id} className="ln-quiz">
          <legend>{q.question}</legend>
          {q.options.map((o) => (
            <label key={o.id}>
              <input type="radio" className="gm-radio" name={q.id} disabled={done} checked={picked[q.id] === o.id}
                onChange={() => { setPicked({ ...picked, [q.id]: o.id }); setState("open"); }} />
              {o.text}
            </label>
          ))}
          {done && (
            <p className={picked[q.id] === q.answer ? "ln-right" : "ln-wrong"}>
              <strong>{picked[q.id] === q.answer ? t.right : t.wrong(q.options.find((o) => o.id === q.answer)?.text ?? "")}</strong> {q.why}
            </p>
          )}
        </fieldset>
      ))}
      <p role="status">{state === "missing" ? t.entryMissing : done ? (all ? t.entryAll : t.entrySome) : ""}</p>
      <div className="ln-actions">
        {done
          ? (
            <>
              {all && <button type="button" className="gm-btn gm-primary" autoFocus onClick={onSkip}>{t.skip}</button>}
              <button type="button" className={`gm-btn${all ? "" : " gm-primary"}`} autoFocus={!all} onClick={onNext}>{t.next(t.step.example)}</button>
            </>
          )
          : <button type="button" className="gm-btn gm-primary" onClick={() => setState(quiz.every((q) => picked[q.id]) ? "done" : "missing")}>{t.entryCheck}</button>}
      </div>
    </section>
  );
}

/** Esempio svolto: si va avanti e indietro a mano, l'impianto è quello intero dopo ogni passo. */
function Example({ example: { data, steps }, t, titleRef, onNext }: StepProps & { example: { data: Lesson["example"]["data"]; steps: ExampleStep[] } }) {
  const [at, setAt] = useState(0);
  const { text, why, build } = steps[at], last = at === steps.length - 1;
  return (
    <section>
      <h2 ref={titleRef} tabIndex={-1}>{t.step.example}</h2>
      <div className="ln-say" role="status">
        <p className="ln-count">{t.exampleOf(at + 1, steps.length)}</p>
        <p className="ln-do">{text}</p>
        <p><strong>{t.why}:</strong> {why}</p>
      </div>
      <div className="ln-actions">
        <button type="button" className="gm-btn" aria-disabled={at === 0} onClick={() => setAt(Math.max(0, at - 1))}>{t.prev}</button>
        <button type="button" className="gm-btn gm-primary" onClick={() => (last ? onNext() : setAt(at + 1))}>{last ? t.next(t.step.half) : t.forward}</button>
      </div>
      <StillBoard data={data} build={build} />
      {data.system === "lan" && <PingBench data={data} links={build.links} config={build.config} />}
    </section>
  );
}

function Recap({ lesson, progress, due, lang, t, titleRef, onReview }: {
  lesson: Lesson; progress: LessonProgress; due: boolean; lang: Lang; t: LearnTexts; titleRef: Ref<HTMLHeadingElement>; onReview: () => void;
}) {
  return (
    <section>
      <h2 ref={titleRef} tabIndex={-1}>{t.recapTitle}</h2>
      <ul className="ln-recap">{lesson.recap.map((r) => <li key={r}>{r}</li>)}</ul>
      <p className="co-notice">{due ? t.reviewDue : progress.next ? t.recapNext(dayText(progress.next, lang)) : t.allDone}</p>
      <div className="ln-actions">
        {due && <button type="button" className="gm-btn gm-primary" onClick={onReview}>{t.doReview}</button>}
        <Link to="/impara" className={`co-btn${due ? "" : " co-btn-primary"}`}>{t.back}</Link>
      </div>
    </section>
  );
}

function Steps({ lesson, id, lang, t, now }: { lesson: Lesson; id: string; lang: Lang; t: LearnTexts; now: () => Date }) {
  const [progress, setProgress] = useState(() => readProgress()[id] ?? NOT_STARTED);
  const due = isDue(progress, now());
  const [step, setStep] = useState<Step | "review">(due ? "review" : STEPS[progress.step]);
  // il ripasso appena riuscito cambia il conto: l'esercizio aperto resta quello
  const [reviewed, setReviewed] = useState(progress.reviews);
  const title = useRef<HTMLHeadingElement>(null);
  const seen = useRef(step);
  useEffect(() => {
    if (seen.current === step) return;
    seen.current = step;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: "start" });
  }, [step]);

  const save = (p: LessonProgress) => {
    if (p === progress) return;
    setProgress(p);
    saveLesson(id, p);
  };
  const go = (to: Step) => {
    save(reach(progress, STEPS.indexOf(to)));
    setStep(to);
  };
  const openReview = () => {
    setReviewed(progress.reviews);
    setStep("review");
  };

  const { variants } = lesson;
  const exercise = {
    half: { exercise: lesson.half, next: "full" },
    full: { exercise: lesson.full, next: "variant" },
    variant: { exercise: variants[0], next: "recap" },
    review: { exercise: variants[(reviewed + 1) % variants.length], next: "recap" },
  } as const;

  function solved() {
    if (step === "review") save(review(progress, now()));
    else if (step === "variant") save(finish(progress, now()));
    else save(reach(progress, STEPS.indexOf(step as Step) + 1));
  }

  const current = STEPS.indexOf(step as Step);
  const common = { t, titleRef: title };
  return (
    <>
      <nav aria-label={t.steps}>
        <p className="ln-at">{step === "review" ? t.review : `${t.current(current + 1, STEPS.length)}: ${t.step[step]}`}</p>
        <ol className="ln-steps">
          {STEPS.map((s, i) => {
            const inside = <><span className={`gm-node${i === current ? " is-now" : i < progress.step || progress.step === LAST ? " is-done" : ""}`} aria-hidden="true" /><span>{t.step[s]}</span></>;
            return (
              <li key={s} className={i < progress.step ? "is-done" : undefined}>
                {i <= progress.step ? <button type="button" aria-current={i === current ? "step" : undefined} onClick={() => go(s)}>{inside}</button> : <div>{inside}</div>}
              </li>
            );
          })}
        </ol>
      </nav>
      {step === "entry" && <Entry quiz={lesson.entry} {...common} onNext={() => go("example")} onSkip={() => go("half")} />}
      {step === "example" && <Example example={lesson.example} {...common} onNext={() => go("half")} />}
      {step === "recap" && <Recap lesson={lesson} progress={progress} due={due} lang={lang} {...common} onReview={openReview} />}
      {step in exercise && (() => {
        const { exercise: e, next } = exercise[step as keyof typeof exercise];
        return <ExerciseStep key={`${step} ${e.id}`} lesson={lesson} exercise={e} {...common} works={step === "review" ? t.worksReview : t.works}
          onSolved={solved} next={{ label: t.next(t.step[next]), go: () => go(next) }} />;
      })()}
    </>
  );
}

export function LessonPage({ id, now = () => new Date() }: { id: string; now?: () => Date }) {
  const [lang] = usePageLang();
  // I componenti del gioco leggono la lingua mentre si disegnano: va cambiata prima di loro
  const english = lang === "en";
  if (isEnglish() !== english) setEnglish(english);
  useLayoutEffect(() => {
    setEnglish(english);
    return () => setEnglish(false);
  }, [english]);

  const t = TEXTS[lang];
  const lesson = useMemo(() => loadLesson(id, lang), [id, lang]);
  return (
    <PublicPage title={lesson?.title ?? t.title}>
      <div className="ln">
        <p><Link to="/impara">{t.back}</Link></p>
        {lesson ? <Steps lesson={lesson} id={id} lang={lang} t={t} now={now} />
          : <p className="co-alert co-alert-err" role="alert">{lesson === null ? t.lessonFailed : t.lessonMissing}</p>}
        <div className="ln-notes"><p>{t.trial}</p><p>{t.safety}</p></div>
      </div>
    </PublicPage>
  );
}
