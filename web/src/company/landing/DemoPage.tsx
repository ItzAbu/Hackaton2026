// Demo pubblica (/demo): si sceglie uno dei due giochi, il server crea una partita di prova (POST /api/demo)
// e si apre il gioco vero su /play/<token>. Le soluzioni restano sul server come per gli inviti normali.
import { useState } from "react";
import { useLang } from "../../lang";
import { TEXTS } from "../publicTexts";
import { Link } from "../router";
import { GAMES } from "./games";

interface Door { role: string; title: string; text: string; place?: string; rooms?: string; image?: string }

export function DemoPage() {
  const [busy, setBusy] = useState<string | null>(null);
  // Si salva lo stato HTTP, non la frase: cambiando lingua il messaggio si traduce (0 = server non raggiunto)
  const [error, setError] = useState<{ role: string; status: number; message?: string } | null>(null);
  const [lang] = useLang();
  const t = TEXTS[lang].demo;
  // In italiano vale il messaggio del server; in inglese si sceglie dallo stato
  const errorText = !error ? "" : !error.status ? t.unreachable : lang === "it" && error.message ? error.message
    : error.status === 409 ? t.limit : error.status === 429 ? t.tooMany : t.failed(error.status);

  async function start(role: string) {
    setBusy(role);
    setError(null);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json().catch(() => ({}))) as { token?: string; message?: string };
      if (!res.ok || !data.token) {
        setError({ role, status: res.status, message: data.message });
        setBusy(null);
        return;
      }
      location.assign(`/play/${encodeURIComponent(data.token)}`);
    } catch {
      setError({ role, status: 0 });
      setBusy(null);
    }
  }

  const games: Door[] = GAMES.map((g) => {
    const x = t.games?.[g.role] ?? { title: g.title, place: g.place, text: g.text, rooms: [g.rooms[0].title, g.rooms[1].title] };
    return { role: g.role, title: x.title, place: x.place, text: x.text, image: g.rooms[1].image, rooms: t.rooms(x.rooms[0], x.rooms[1], g.rooms[0].minutes + g.rooms[1].minutes) };
  });
  // /demo?gioco=elettricista: il link degli annunci (GamesPage.tsx) mette quel gioco per primo.
  // Il sistemista è in prova: non è nell'elenco pubblico, ci si arriva solo così e parte solo se il server lo offre
  const wanted = new URLSearchParams(location.search).get("gioco");
  const chosen = wanted === "sistemista" ? { role: wanted, ...t.trial } : games.find((g) => g.role === wanted);

  const door = (g: Door) => (
    <section key={g.role} className={`lp-door${g === chosen ? " is-chosen" : ""}`} aria-labelledby={`lp-demo-${g.role}`}>
      {g.image && <img src={g.image} width={960} height={540} alt={t.shot(g.title)} />}
      <div className="lp-door-in">
        <h2 id={`lp-demo-${g.role}`}>{g.title}</h2>
        {g.place && <p className="lp-door-place">{g.place}</p>}
        <p>{g.text}</p>
        {g.rooms && <p>{g.rooms}</p>}
        {g === chosen && <p><strong>{t.safe}</strong></p>}
        <button type="button" className={`co-btn lp-btn-lg ${chosen && g !== chosen ? "co-btn-secondary" : "co-btn-primary"}`} disabled={busy !== null} onClick={() => start(g.role)}>
          {busy === g.role ? t.preparing : <span>{t.play}<span className="co-sr">{t.playAs(g.title)}</span></span>}
        </button>
        {error?.role === g.role && <p className="co-alert co-alert-err" role="alert">{errorText}</p>}
      </div>
    </section>
  );

  return (
    <>
      <p className="lp-road-intro">
        {t.intro}
        {t.language && <strong> {t.language}</strong>}
      </p>
      {chosen && door(chosen)}
      {chosen && <h2 className="lp-demo-others">{t.others}</h2>}
      <div className="lp-demo">{games.filter((g) => g !== chosen).map(door)}</div>
      <p className="lp-demo-learn">{t.learn} <Link to="/impara">{t.learnLink}</Link></p>
      <p className="co-sr" role="status">{busy ? t.preparingGame : ""}</p>
    </>
  );
}
