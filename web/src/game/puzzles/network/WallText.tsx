/** Che cosa indica il mirino e che cosa si ha in mano. Due avvisi separati: quando cambia uno, l'altro non si rilegge. */
export function WallText({ aim, held }: { aim: string; held: string }) {
  return (
    <div className="gm-wall">
      <span className="gm-plate" role="status">{aim}</span>
      <span className="gm-plate" role="status">{held}</span>
    </div>
  );
}
