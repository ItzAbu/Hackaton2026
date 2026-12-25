import { planWarning } from "./plans";
import { Link } from "./router";
import { useAccess } from "./team";
import type { PlanResource } from "./types";
import { usePlan } from "./usePlan";

/** Avviso dove si crea qualcosa: dall'80% del limite, al limite o con l'abbonamento sospeso. `refresh`: ciò che cambia dopo una creazione. */
export function PlanNotice(props: { resource: PlanResource; refresh?: unknown }) {
  // il piano lo legge solo il titolare: agli altri, al limite, lo dice l'errore del server
  return useAccess().own && <Notice {...props} />;
}

function Notice({ resource, refresh }: { resource: PlanResource; refresh?: unknown }) {
  const { plan } = usePlan(refresh);
  const text = plan && planWarning(plan, resource);
  return text && <p className="co-notice" role="status">{text} <Link to="/company/settings">Vedi il piano</Link></p>;
}
