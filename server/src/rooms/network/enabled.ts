/**
 * Impianti da costruire (enigmi `network`) nelle partite, nella demo e in "Crea stanza".
 * Spenti di base; NETWORK_ENABLED=1 li accende, per ora solo sul server di prova in rete locale.
 * Accenderli per i candidati solo quando il web ha sia la parete 3D (game/engine/impianti) sia il pannello 2D (game/puzzles/network),
 * provati su computer, telefono e visore: prima, chi riceve un impianto non può risolverlo.
 * Non spegnerli con partite in corso: gli impianti già estratti sparirebbero dalle loro stanze.
 */
export const NETWORK_ENABLED: boolean = process.env.NETWORK_ENABLED === "1";
