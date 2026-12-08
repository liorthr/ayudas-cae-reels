import type React from "react";
import { staticFile } from "remotion";

/** Style CSS d'une feuille de papier (pour les blocs de texte HTML) : couleur + grain en multiply + ombre portée. */
export const paper = (color: string, tex: "grain" | "kraft" | "cardboard" = "grain", lift = 1): React.CSSProperties => ({
  backgroundColor: color,
  backgroundImage: `url(${staticFile(`textures/${tex}.png`)})`,
  backgroundBlendMode: "multiply",
  backgroundSize: "512px 512px",
  boxShadow: `${2 * lift}px ${6 * lift}px ${10 * lift}px rgba(42,28,8,${0.18 + 0.06 * lift})`,
});
