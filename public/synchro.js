// Chaque mesure : heure locale d'envoi, heure du serveur, heure locale de retour (en ms).
// L'aller-retour le plus court est le moins faussé par le réseau.
export function calculerDecalage(mesures) {
  let m = null;
  for (const x of mesures) if (!m || x.retour - x.envoi < m.retour - m.envoi) m = x;
  if (!m) return null;
  return { decalage: m.serveur - (m.envoi + m.retour) / 2, precision: (m.retour - m.envoi) / 2 };
}
