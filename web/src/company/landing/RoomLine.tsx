// La linea della home: le cinque stanze di un gioco in scala con i minuti. Scegliere una stanza mostra la sua schermata vera.
import { useState, type CSSProperties } from "react";
import { GAMES } from "./games";

export function RoomLine() {
  const [on, setOn] = useState({ game: 1, room: 0 });
  const game = GAMES[on.game];
  const room = game.rooms[on.room];
  return (
    <div className="lp-stage">
      <div className="lp-pic">
        <img key={room.image} src={room.image} width={960} height={540} alt={`Schermata del gioco ${game.title}, stanza ${room.n}, livello ${room.title}`} />
      </div>
      <div className="lp-run">
        <fieldset className="lp-games">
          <legend className="co-sr">Scegli un gioco</legend>
          {GAMES.map((g, i) => (
            <label key={g.role}>
              <input type="radio" name="lp-gioco" checked={on.game === i} onChange={() => setOn({ game: i, room: 0 })} />
              <span>{g.title}</span>
            </label>
          ))}
        </fieldset>
        <div>
          <fieldset className="lp-line">
            <legend className="co-sr">Scegli una stanza da guardare</legend>
            {game.rooms.map((r, i) => (
              <label key={r.n} className={`lp-stop${i <= on.room ? " is-on" : ""}`} style={{ "--min": r.minutes } as CSSProperties}>
                <input type="radio" name="lp-stanza" checked={on.room === i} onChange={() => setOn({ game: on.game, room: i })} />
                <b><span className="co-sr">Stanza {r.n}: </span>{r.title}</b>
                <span>{r.minutes} min</span>
              </label>
            ))}
          </fieldset>
          <p className="lp-cap" aria-hidden="true">Stanza {room.n}: {room.title}</p>
        </div>
      </div>
    </div>
  );
}
