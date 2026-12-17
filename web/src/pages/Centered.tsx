import type { ReactNode } from "react";

export function Centered({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div style={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div
        className="panel"
        style={{
          width: "100%", maxWidth: wide ? 760 : 560, lineHeight: 1.5, fontSize: 16,
          fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
          background: "#1d1a14", color: "#f6f1e4",
          borderRadius: 0, border: "3px solid #f6f1e4", boxShadow: "4px 4px 0 #000",
        }}
      >
        {children}
      </div>
    </div>
  );
}
