import type { GameApi } from "./gameApi";
import { httpApi } from "./httpApi";

export type { GameApi } from "./gameApi";

// In sviluppo, con VITE_API=mock (o ?mock nell'URL), si usa il server finto.
// Il mock contiene soluzioni di prova: non entra mai nella build di produzione.
export async function loadApi(): Promise<GameApi> {
  if (import.meta.env.DEV) {
    const wantMock =
      import.meta.env.VITE_API === "mock" || new URLSearchParams(location.search).has("mock");
    if (wantMock) {
      const { mockApi } = await import("./mock/mockApi");
      return mockApi;
    }
  }
  return httpApi;
}
