// The words on the picture, in the poster's lettering, drawn over the graded frame.
import { H, W } from './stage';
const FACE = '"Palatino Linotype", Palatino, "Book Antiqua", serif';
const out = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

interface Line { readonly text: string; readonly from: number; readonly to: number }
/** One short line on four of the shots; seconds into the shot. */
export const LINES: Readonly<Record<string, Line>> = {
  charge: { text: 'THEY ARE COMING', from: 0.35, to: 2.31 },
  build: { text: 'BUILD YOUR CASTLE', from: 0.05, to: 3.43 },
  march: { text: 'RAISE YOUR ARMY', from: 0.05, to: 1.43 },
  catapults: { text: 'BREAK THEIR WALLS', from: 0.05, to: 1.72 },
};

function gold(g: CanvasRenderingContext2D, y: number, size: number): CanvasGradient {
  const f = g.createLinearGradient(0, y - size * 0.72, 0, y + size * 0.05);
  f.addColorStop(0, '#fff2c4'); f.addColorStop(0.45, '#f6c75a'); f.addColorStop(1, '#a8641c');
  return f;
}
function text(g: CanvasRenderingContext2D, s: string, y: number, size: number, spacing: number, alpha: number, fill: string | CanvasGradient, glow = 28): void {
  g.save(); g.globalAlpha = alpha; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `bold ${size}px ${FACE}`; g.letterSpacing = `${spacing}px`;
  g.shadowColor = 'rgba(20,4,6,.95)'; g.shadowBlur = glow; g.shadowOffsetY = 4; g.fillStyle = fill;
  g.fillText(s, W / 2 + spacing / 2, y); g.fillText(s, W / 2 + spacing / 2, y);
  g.restore();
}
const about = (g: CanvasRenderingContext2D, x: number, y: number, k: number, draw: () => void): void => { g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y); draw(); g.restore(); };

/** Draws shot `name`'s words `t` seconds in; `beat` is a beat's length. */
export function titles(g: CanvasRenderingContext2D, name: string, t: number, beat: number): void {
  const line = LINES[name];
  if (line && t >= line.from) {
    const a = out((t - line.from) / 0.22); const k = 1 + 0.035 * (t - line.from) + 0.14 * (1 - a);
    const shade = g.createLinearGradient(0, H * 0.68, 0, H); shade.addColorStop(0, 'rgba(12,3,5,0)'); shade.addColorStop(1, 'rgba(12,3,5,.62)');
    g.save(); g.globalAlpha = a; g.fillStyle = shade; g.fillRect(0, H * 0.68, W, H * 0.32); g.restore();
    about(g, W / 2, H * 0.88, k, () => text(g, line.text, H * 0.9, 104, 16, a, gold(g, H * 0.9, 104)));
  }
  if (name === 'ruin') { const f = Math.min(1, Math.max(0, (t - 3.2 * beat) / (0.7 * beat))); g.fillStyle = `rgba(0,0,0,${f * f})`; g.fillRect(0, 0, W, H); }
  if (name === 'title') endCard(g, t, beat);
}

function endCard(g: CanvasRenderingContext2D, t: number, beat: number): void {
  const slam = 1 + 0.5 * (1 - out(t / 0.18)) + 0.008 * t;
  about(g, W / 2, H * 0.32, slam, () => {
    text(g, 'WARRIORS', H * 0.315, 218, 20, 1, gold(g, H * 0.315, 218), 50);
    text(g, '& CAVALRY', H * 0.465, 132, 34, 1, gold(g, H * 0.465, 132), 40);
  });
  const c = t - 2 * beat;
  if (c < 0) return;
  const a = out(c / 0.2); const hit = Math.exp(-Math.max(0, t - 6 * beat) * 5) * (t >= 6 * beat ? 1 : 0);
  about(g, W / 2, H * 0.65, 1 + 0.25 * (1 - a) + 0.05 * hit, () => {
    g.save(); g.globalAlpha = a;
    const [bw, bh] = [1010, 150]; const [x, y] = [(W - bw) / 2, H * 0.65 - bh / 2];
    const f = g.createLinearGradient(0, y, 0, y + bh); f.addColorStop(0, '#ffe08a'); f.addColorStop(0.5, '#f5b434'); f.addColorStop(1, '#d1831a');
    g.shadowColor = `rgba(255,170,50,${0.45 + 0.5 * hit})`; g.shadowBlur = 50 + 60 * hit; g.fillStyle = f;
    g.beginPath(); g.roundRect(x, y, bw, bh, 18); g.fill(); g.shadowBlur = 0;
    g.lineWidth = 5; g.strokeStyle = '#4a1d08'; g.beginPath(); g.roundRect(x + 8, y + 8, bw - 16, bh - 16, 12); g.stroke();
    g.fillStyle = '#35100a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 76px ${FACE}`; g.letterSpacing = '2px';
    g.fillText('Play at wojownicy.online', W / 2, H * 0.65 + 4);
    g.restore();
  });
}
