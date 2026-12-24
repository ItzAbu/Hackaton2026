// Demo pubblica (/demo): si sceglie uno dei due giochi, il server crea una partita di prova (POST /api/demo)
// e si apre il gioco vero su /play/<token>. Le soluzioni restano sul server come per gli inviti normali.
import { useState } from "react";
import { useLang } from "../../lang";
import { TEXTS } from "../publicTexts";
import { Link } from "../router";
import { GAMES } from "./games";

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

  // gioco in prova: non è nell'elenco pubblico, ci si arriva dall'area aziende quando il server lo offre
  const trial = new URLSearchParams(location.search).get("gioco") === "sistemista";

  return (
    <>
      {trial && (
        <section className="lp-door">
          <div className="lp-door-in">
            <h2>{lang === "it" ? "Sistemista di rete" : "Network engineer"}</h2>
            <p>{lang === "it" ? "Costruisci una rete da zero: colleghi gli apparati, li configuri e provi con il ping. Gioco in prova."
              : "Build a network from scratch: connect the devices, configure them and test with ping. This game is still on trial."}</p>
            <button type="button" className="co-btn co-btn-primary lp-btn-lg" disabled={busy !== null} onClick={() => start("sistemista")}>{busy === "sistemista" ? t.preparing : t.play}</button>
            {error?.role === "sistemista" && <p className="co-alert co-alert-err" role="alert">{errorText}</p>}
          </div>
        </section>
      )}
      <p className="lp-road-intro">
        {t.intro}
        {t.language && <strong> {t.language}</strong>}
      </p>
      <div className="lp-demo">
        {GAMES.map((g) => {
          const x = t.games?.[g.role] ?? { title: g.title, place: g.place, text: g.text, rooms: [g.rooms[0].title, g.rooms[1].title] };
          return (
          <section key={g.role} className="lp-door" aria-labelledby={`lp-demo-${g.role}`}>
            <img src={g.rooms[1].image} width={960} height={540} alt={t.shot(x.title)} />
            <div className="lp-door-in">
              <h2 id={`lp-demo-${g.role}`}>{x.title}</h2>
              <p className="lp-door-place">{x.place}</p>
              <p>{x.text}</p>
              <p>{t.rooms(x.rooms[0], x.rooms[1], g.rooms[0].minutes + g.rooms[1].minutes)}</p>
              <button type="button" className="co-btn co-btn-primary lp-btn-lg" disabled={busy !== null} onClick={() => start(g.role)}>
                {busy === g.role ? t.preparing : <span>{t.play}<span className="co-sr">{t.playAs(x.title)}</span></span>}
              </button>
              {error?.role === g.role && <p className="co-alert co-alert-err" role="alert">{errorText}</p>}
            </div>
          </section>
          );
        })}
      </div>
      <p className="lp-demo-learn">{t.learn} <Link to="/impara">{t.learnLink}</Link></p>
      <p className="co-sr" role="status">{busy ? t.preparingGame : ""}</p>
    </>
  );
}
