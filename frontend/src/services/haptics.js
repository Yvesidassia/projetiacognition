/**
 * Moteur de retour haptique (Vibration API).
 * Fournit des retours tactiles distincts sans aucun texte à l'écran.
 */
export const haptics = {
  tap() {
    if (navigator.vibrate) navigator.vibrate(25);
  },
  success() {
    if (navigator.vibrate) navigator.vibrate([40, 40, 80]);
  },
  error() {
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  },
  syllablePulse() {
    if (navigator.vibrate) navigator.vibrate(60);
  },
};
