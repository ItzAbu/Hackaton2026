// La partita di esempio in scala con i minuti: ogni schermata è larga (alta, su telefono) quanto il tempo massimo della stanza.
import type { CSSProperties } from "react";
import { mmss } from "../format";
import { EXAMPLE } from "./example";
import { GAMES } from "./games";
import type { HomeTexts } from "./texts";

/** Taglio di ogni schermata (object-position) che tiene la porta nell'inquadratura */
const DOOR_X = [100, 72, 23, 50, 30];

export function RoomLine({ t }: { t: HomeTexts["match"] }) {
  return (
    <ol className="lp-match">
      {GAMES[0].rooms.map((room, i) => {
        const played = EXAMPLE.rooms![i];
        return (
          <li key={room.n} style={{ "--min": room.minutes, "--run": `${(played.durationSec! / (room.minutes * 60)) * 100}%` } as CSSProperties}>
            <div className="lp-match-pic"><img src={room.image} loading="lazy" width={1920} height={1080} alt={t.shot(room.n)} style={{ objectPosition: `${DOOR_X[i]}% 50%` }} /></div>
            <div className="lp-match-text">
              <i aria-hidden="true" />
              <h3>{t.rooms[i][0]}</h3>
              <p className="lp-match-time">{t.time(mmss(played.durationSec), room.minutes)}</p>
              <p>{t.rooms[i][1]}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
