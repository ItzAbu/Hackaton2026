import { useEffect, useState } from "react";
import { getBinds, onBindsChange } from "../game/engine";

/** Tasti correnti, aggiornati quando cambiano. Restano solo nel browser. */
export function useBinds() {
  const [binds, setBinds] = useState(getBinds);
  useEffect(() => onBindsChange(() => setBinds(getBinds())), []);
  return binds;
}
