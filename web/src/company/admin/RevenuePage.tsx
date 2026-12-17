import { ComingSoon } from "../ComingSoon";

const ITEMS: { title: string; text: string }[] = [
  { title: "Piani e abbonamenti", text: "Quali piani sono attivi e quante aziende li hanno scelti." },
  { title: "Entrate mensili ricorrenti", text: "L'andamento delle entrate mese per mese." },
  { title: "Fatture", text: "L'elenco delle fatture emesse e il loro stato di pagamento." },
  { title: "Aziende per piano", text: "La suddivisione dei clienti tra i piani disponibili." },
];

export function RevenuePage() {
  return (
    <ComingSoon title="Guadagni" intro="Qui vedrai i guadagni del servizio, appena ci saranno piani e pagamenti.">
      <div className="co-grid-cards">
        {ITEMS.map((i) => (
          <section key={i.title} className="co-card">
            <h2 className="co-h2">{i.title}</h2>
            <p className="co-caption">{i.text}</p>
            <div className="ad-ghost" aria-hidden="true" />
          </section>
        ))}
      </div>
    </ComingSoon>
  );
}
