import type { ReactNode } from "react";
import { Centered } from "./Centered";

export function MessagePage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Centered>
      <h1 style={{ marginTop: 0, fontSize: 22, textTransform: "uppercase", letterSpacing: 1 }}>{title}</h1>
      {children && <div style={{ color: "var(--muted)" }}>{children}</div>}
    </Centered>
  );
}
