// Il quadro della home: un interruttore per ogni stanza dei due giochi. Alzarne uno mostra la schermata di quella stanza.
import { useState } from "react";
import { GAMES } from "./games";

export function RoomPanel() {
  const [on, setOn] = useState({ game: 0, room: 0 });
  const game = GAMES[on.game];
  const room = game.rooms[on.room];
  return (
    <fieldset className="lp-quadro">
      <legend className="lp-sr">Scegli una stanza da guardare</legend>
      <div className="lp-screen">
        <img key={room.image} src={room.image} width={960} height={540} alt={`Schermata del gioco ${game.title}, stanza ${room.n}, livello ${room.title}`} />
      </div>
      <p className="lp-screen-label" aria-live="polite">
        <strong>Stanza {room.n}: {room.title}</strong>
        <span>{room.minutes} minuti al massimo</span>
      </p>
      {GAMES.map((g, gi) => (
        <div key={g.role} className="lp-rail" role="group" aria-label={g.title}>
          <span className="lp-tape" aria-hidden="true">{g.title}</span>
          <div className="lp-breakers">
            {g.rooms.map((r, ri) => (
              <label key={r.n} className="lp-breaker" title={r.title}>
                <input
                  type="radio"
                  name="lp-stanza"
                  className="lp-sr"
                  checked={on.game === gi && on.room === ri}
                  onChange={() => setOn({ game: gi, room: ri })}
                  aria-label={`${g.title}, stanza ${r.n}: ${r.title}`}
                />
                <i aria-hidden="true" />
                <span aria-hidden="true">{r.n}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
