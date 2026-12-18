// Sfondo "tramonto in montagna" per le pagine di accesso. Stile in company.css (sezione Accesso).
export function AuthBackdrop() {
  return (
    <svg className="co-auth-bg" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="co-auth-glow-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ff9d6b" stopOpacity=".65" />
          <stop offset=".5" stopColor="#ff9d6b" stopOpacity=".3" />
          <stop offset="1" stopColor="#ff9d6b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="co-auth-glow" cx="960" cy="220" rx="720" ry="220" fill="url(#co-auth-glow-grad)" />
      <path className="co-auth-range co-auth-range-1" fill="#2a4a86" d="M-160 260 L80 170 L230 240 L420 120 L600 230 L790 150 L980 250 L1160 130 L1340 230 L1480 180 L1600 260 L1600 400 L-160 400 Z" />
      <path className="co-auth-range co-auth-range-2" fill="#173064" d="M-160 300 L60 230 L260 300 L500 200 L720 310 L940 220 L1180 310 L1400 240 L1600 300 L1600 400 L-160 400 Z" />
      <path className="co-auth-range co-auth-range-3" fill="#0b1a3d" d="M-160 350 L140 300 L380 350 L640 290 L900 360 L1160 300 L1420 350 L1600 320 L1600 400 L-160 400 Z" />
    </svg>
  );
}
