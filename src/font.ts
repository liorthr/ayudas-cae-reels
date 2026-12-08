import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
// Baloo 2 (licence OFL) embarquée dans le repo : aucun appel réseau au rendu. Sous-ensemble « latin » :
// couvre tout l'espagnol (á é í ó ú ü ñ Ñ ¿ ¡ « » €).
export const fontFamily = "Baloo2";
for (const w of ["600", "700", "800"]) {
  loadFont({ family: fontFamily, url: staticFile(`fonts/baloo-2-latin-${w}-normal.woff2`), weight: w, format: "woff2" });
}
