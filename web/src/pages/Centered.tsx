import type { ReactNode } from "react";

export function Centered({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div
        className="panel"
        style={{
          width: "100%", maxWidth: wide ? 760 : 560, lineHeight: 1.5,
          fontFamily: "ui-monospace, Consolas, 'Courier New', monospace",
          borderRadius: 0, border: "3px solid #e8eef8", boxShadow: "4px 4px 0 #000",
        }}
      >
        {children}
      </div>
    </div>
  );
}
