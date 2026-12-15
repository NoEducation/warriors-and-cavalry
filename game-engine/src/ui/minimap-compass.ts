// The chart stays north-up. Only the garnet end of the needle follows the camera.
const points = Array.from({ length: 8 }, (_, i) =>
  `<g transform="rotate(${i * 45} 16 16)">
    <path d="M16 2L19 16H16Z" fill="#ecc577"/>
    <path d="M16 2L13 16H16Z" fill="#865326"/>
  </g>`).join('');

export const COMPASS_ROSE = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="16" r="14.8" fill="#170f0b" stroke="#c9984b" stroke-width="1.5"/>
  <circle cx="16" cy="16" r="11" fill="none" stroke="#93622d"/>
  ${points}
  <g class="needle">
    <path d="M16 31L12 16H20Z" fill="#ffebbc" stroke="#4f3215"/>
    <path d="M16 1L11 17H21Z" fill="#d12722" stroke="#ffb167" stroke-width=".8"/>
    <path d="M16 3V16H13Z" fill="#ff7855"/>
  </g>
  <circle cx="16" cy="16" r="2.6" fill="#ffd47a" stroke="#402708"/>
</svg>`;
