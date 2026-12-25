// A che cosa si invita: una posizione, che decide anche il gioco, oppure un gioco scelto a mano.
import { useId, useState, type ReactNode } from "react";
import { positionGame, positionState } from "./positions";
import type { CustomGame, Game, Position } from "./types";

export function GameSelect({ value, onChange, games, customGames, failed, disabled }: {
  value: string; onChange: (id: string) => void; games: Game[] | null; customGames: CustomGame[]; failed: boolean; disabled?: boolean;
}) {
  return (
    <label className="co-field">
      <span>Gioco</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled || !games}>
        {!games && <option value="">{failed ? "Non disponibile" : "Carico i giochi..."}</option>}
        {customGames.length > 0 && (
          <optgroup label="I tuoi giochi">
            {customGames.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </optgroup>
        )}
        <optgroup label="Giochi pronti">
          {games?.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </optgroup>
      </select>
    </label>
  );
}

/** Solo giochi attivi sul server: un ruolo spento o inventato nell'indirizzo non si può scegliere. */
export function pickGame(wanted: string, games: Game[] | null, customGames: CustomGame[]): { role?: string; customGameId?: string; name?: string } {
  const custom = customGames.find((g) => g.id === wanted);
  if (custom) return { role: custom.role, customGameId: custom.id, name: custom.name };
  const game = games?.find((g) => g.id === wanted) ?? games?.[0];
  return { role: game?.id, name: game?.title };
}

export interface InviteTarget { role?: string; customGameId?: string; positionId?: string; name?: string }

/** Scelta e campi per l'invito singolo e per quello di gruppo. Senza posizioni aperte resta solo il gioco. */
export function useInviteTarget({ games, customGames, failed, positions, initialGame, initialPosition }: {
  games: Game[] | null; customGames: CustomGame[]; failed: boolean; positions: Position[]; initialGame: string; initialPosition: string;
}): { target: InviteTarget; fields: ReactNode } {
  const [game, setGame] = useState(initialGame);
  const [wanted, setWanted] = useState(initialPosition);
  const note = useId();
  const open = positions.filter((p) => positionState(p) === "open");
  const position = open.find((p) => p.id === wanted);
  const picked = pickGame(game, games, customGames);
  const target = position
    ? { role: position.role, customGameId: position.customGameId ?? undefined, positionId: position.id, name: positionGame(position) }
    : picked;
  return {
    target,
    fields: (
      <>
        {open.length > 0 && (
          <label className="co-field">
            <span>Posizione</span>
            <select value={position?.id ?? ""} onChange={(e) => setWanted(e.target.value)}>
              <option value="">Nessuna</option>
              {open.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
        )}
        {position ? (
          <div className="co-field">
            <label className="co-field">
              <span>Gioco</span>
              <input readOnly value={positionGame(position)} aria-describedby={note} />
            </label>
            <span className="co-caption" id={note}>È il gioco della posizione, uguale per tutti i suoi candidati.</span>
          </div>
        ) : (
          <GameSelect value={picked.customGameId ?? picked.role ?? ""} onChange={setGame} games={games} customGames={customGames} failed={failed} />
        )}
      </>
    ),
  };
}
