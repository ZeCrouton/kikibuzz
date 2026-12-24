// Le plus petit temps de réaction gagne, quel que soit l'ordre d'arrivée des messages.
// Égalité parfaite : tirage au sort.
export function trancher(buzz, hasard = Math.random) {
  if (!buzz.length) return { gagnant: null, exaequo: false };
  const mieux = Math.min(...buzz.map(b => b.rt)), premiers = buzz.filter(b => b.rt === mieux);
  return { gagnant: premiers[Math.floor(hasard() * premiers.length)].id, exaequo: premiers.length > 1 };
}
