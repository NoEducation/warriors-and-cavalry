// Tiny tiled backgrounds shared by every panel. Draw once, with no external asset requests.
function image(body: string, width: number, height: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Set the four orientations of the corner plate, vine and oak grain on the page before showing menus. */
export function installMetalwork(root: HTMLElement): void {
  const plate = `
    <defs><linearGradient id="brass" x2=".6" y2="1">
      <stop stop-color="#fff0b8"/><stop offset=".23" stop-color="#c88a3d"/>
      <stop offset=".52" stop-color="#6b411f"/><stop offset=".78" stop-color="#ce994b"/>
      <stop offset="1" stop-color="#412614"/>
    </linearGradient></defs>
    <path d="M1 1H29L25 6H19Q18 17 6 19V25L1 29Z" fill="url(#brass)" stroke="#38200b"/>
    <path d="M2 28V2H28" fill="none" stroke="#f1c778"/>
    <path d="M7 7C5 2 13 2 11 7C16 5 16 13 11 11C13 16 5 16 7 11C2 13 2 5 7 7" fill="#221307" stroke="#e0b362"/>
    <circle cx="21" cy="3.5" r="1.6" fill="url(#brass)" stroke="#553716"/>
    <circle cy="21" cx="3.5" r="1.6" fill="url(#brass)" stroke="#553716"/>`;
  for (let i = 0; i < 4; i++) {
    root.style.setProperty(`--plate-${i}`, image(`<g transform="rotate(${i * 90} 15 15)">${plate}</g>`, 30, 30));
  }
  const sprig = `<path d="M1 14Q14 2 29 13T53 11" fill="none" stroke="#b48136" stroke-width="1.6"/>
    <path d="M8 9Q10 1 19 3Q17 8 8 9M15 8Q22 10 21 18Q14 15 15 8M29 13Q25 6 34 3Q36 9 29 13M37 16Q38 21 46 20Q44 15 37 16" fill="url(#leaf)"/>`;
  root.style.setProperty('--vine', image(`<defs><linearGradient id="leaf" x2=".5" y2="1">
    <stop stop-color="#ffdf81"/><stop offset="1" stop-color="#885115"/></linearGradient></defs>
    ${sprig}<g transform="translate(112) scale(-1 1)">${sprig}</g>
    <path d="M56 5L61 12 56 19 51 12Z" fill="url(#leaf)"/>`, 112, 24));
  root.style.setProperty('--grain', image(`<filter id="oak">
    <feTurbulence type="fractalNoise" baseFrequency=".02 .45" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix values="0 0 0 0 1  0 0 0 0 .76  0 0 0 0 .48  .23 0 0 0 -.105"/>
    </filter><rect width="100%" height="100%" filter="url(#oak)"/>`, 280, 114));
}
