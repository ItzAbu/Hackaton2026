import { useState } from "react";
import { ApiError, candidateApi } from "./api";

// Chiave del token dell'area aziende (stessa di ../api.ts).
const COMPANY_TOKEN_KEY = "companyToken";

// Apre l'area aziende con lo stesso account: chiede il token azienda, lo salva e ricarica su /company
// (ricarica voluta: l'area aziende legge il token all'avvio).
export function OpenCompanyButton({ label = "Apri l'area aziende" }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const r = await candidateApi.companySession();
      localStorage.setItem(COMPANY_TOKEN_KEY, r.token);
      location.assign("/company");
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "Non risulta nessuna azienda collegata al tuo account."
          : err instanceof Error
            ? err.message
            : "Errore imprevisto.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="cp-stack">
      <div>
        <button type="button" className="co-btn co-btn-primary" onClick={open} disabled={busy}>
          {busy ? "Apro..." : label}
        </button>
      </div>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
    </div>
  );
}
