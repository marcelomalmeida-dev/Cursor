import lgLight from "./assets/logos/lg-light.png"
import lgDark from "./assets/logos/lg-dark.png"
import bekoLight from "./assets/logos/beko-light.png"
import bekoDark from "./assets/logos/beko-dark.png"

const LOGOS: Record<string, { light: string; dark: string }> = {
  LG: { light: lgLight, dark: lgDark },
  Beko: { light: bekoLight, dark: bekoDark },
}

export function logoMarca(marca: string | undefined, theme: "light" | "dark"): string | null {
  if (!marca) return null
  const hit = LOGOS[marca]
  return hit ? hit[theme] : null
}
