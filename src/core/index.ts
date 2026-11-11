export { SpeedGame, type GameHost } from './game.js';

/** Load the display fonts before canvas textures are drawn (falls back to system fonts after a timeout). */
export async function loadFonts(timeoutMs = 2500): Promise<void> {
  if (!document.getElementById('swt-fonts')) {
    const link = document.createElement('link');
    link.id = 'swt-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@500;700;800;900&display=swap';
    document.head.appendChild(link);
  }
  if (!document.fonts) return;
  const wait = Promise.all([
    document.fonts.load('900 40px "Archivo Black"'),
    document.fonts.load('800 14px Inter'),
  ]).then(() => undefined);
  await Promise.race([wait, new Promise<void>(r => setTimeout(r, timeoutMs))]).catch(() => undefined);
}
