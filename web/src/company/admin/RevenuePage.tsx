import { ComingSoon } from "../ComingSoon";
import { PLANS, formatCandidates, formatGames, formatPrice } from "../plans";

const ITEMS: { title: string; text: string }[] = [
  { title: "Abbonamenti attivi per piano", text: "Quante aziende hanno scelto Starter, Pro o Enterprise." },
  { title: "Entrate annue ricorrenti", text: "L'andamento delle entrate dagli abbonamenti annuali." },
  { title: "Rinnovi", text: "Quali abbonamenti stanno per scadere e quali sono stati rinnovati." },
  { title: "Fatture", text: "L'elenco delle fatture emesse e il loro stato di pagamento." },
];

export function RevenuePage() {
  return (
    <ComingSoon title="Guadagni" intro="Qui vedrai i guadagni del servizio, appena ci saranno piani e pagamenti. I candidati usano SkillEscape gratis.">
      <h2 className="co-h2">Listino dei piani</h2>
      <div className="co-grid-cards">
        {PLANS.map((p) => (
          <section key={p.id} className="co-card">
            <h3 className="co-h2">
              {p.name}
              {p.recommended ? " (consigliato)" : ""}
            </h3>
            <p>
              <strong>{formatPrice(p.yearlyPriceEur)}</strong>
            </p>
            <ul className="co-list">
              <li>{formatCandidates(p)}</li>
              <li>{formatGames(p)}</li>
              <li>{p.vr ? "Realtà virtuale inclusa" : "Senza realtà virtuale"}</li>
            </ul>
          </section>
        ))}
      </div>
      <h2 className="co-h2">Cosa ci sarà</h2>
      <div className="co-grid-cards">
        {ITEMS.map((i) => (
          <section key={i.title} className="co-card">
            <h3 className="co-h2">{i.title}</h3>
            <p className="co-caption">{i.text}</p>
            <div className="ad-ghost" aria-hidden="true" />
          </section>
        ))}
      </div>
    </ComingSoon>
  );
}
