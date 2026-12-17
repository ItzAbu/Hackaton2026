// Logo ufficiale di SkillEscape (immagine fornita dall'azienda, sfondo trasparente).
import logoUrl from "./skillescape-logo.png";
import markUrl from "./skillescape-mark.png";
import { PRODUCT_NAME } from "../brand";

/** Logo completo (visore con la scritta). height in px; la larghezza segue le proporzioni. */
export function BrandLogo({ height = 36, className }: { height?: number; className?: string }) {
  return <img src={logoUrl} alt={PRODUCT_NAME} height={height} width={Math.round((height * 480) / 266)} className={className} style={{ display: "block" }} />;
}

/** Solo il visore, quadrato: per barre strette, avatar e icone. */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return <img src={markUrl} alt="" aria-hidden="true" width={size} height={size} className={className} style={{ display: "block" }} />;
}
