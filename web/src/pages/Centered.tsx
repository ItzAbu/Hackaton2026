import type { ReactNode } from "react";

export function Centered({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="panel" style={{ width: "100%", maxWidth: wide ? 720 : 520, lineHeight: 1.5 }}>
        {children}
      </div>
    </div>
  );
}
