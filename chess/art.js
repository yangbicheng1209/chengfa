// Original, transparent character art. Chess labels are supplied by the board.
const heroes = {
  k: `<path fill="#e94f53" d="M15 62l3-17 8-6h12l8 6 3 17z"/>
    <path fill="#dcecf3" d="M22 43l10 8 10-8 3 19H19z"/>
    <path fill="#e94f53" d="M28 48h8l3 14H25z"/>
    <path fill="#e5f0f5" d="M19 19l8-6h10l8 6-1 17-8 8h-8l-8-8z"/>
    <path fill="#a9c2d3" d="M29 16l3-12 4 12-1 14h-6z"/>
    <path fill="#ffe78c" d="M22 25l9 4-3 6-6-2zm20 0l-9 4 3 6 6-2z"/>
    <path fill="#c34249" d="M29 37h6l-3 4z"/>
    <path fill="#6eddf0" d="M28 51h8v7h-8z"/>
    <path fill="#f9ffff" stroke="none" d="M22 19l5-3v6l-5 2zm-1 28l5 4-2 8h-3z"/>
    <path fill="#b7cedd" d="M13 59h15v7H12zm23 0h15l1 7H36z"/>`,
  q: `<path fill="#8c70c8" d="M17 37l-5 24 9-5 11 9 11-9 9 5-5-24-15-7z"/>
    <path fill="#e5edf8" d="M24 41h16l4 21H20z"/>
    <path fill="#a47ad2" d="M28 42h8l4 20H24z"/>
    <path fill="#dce9f4" d="M19 20l7-7h12l7 7-2 16-11 10-11-10z"/>
    <path fill="#9d79d0" d="M20 24L14 9l11 8 7-12 7 12 11-8-6 15-12 5z"/>
    <path fill="#ffe49c" d="M23 28l8 3-4 5-5-3zm18 0l-8 3 4 5 5-3z"/>
    <path fill="#f5b0d7" d="M29 17l3-5 3 5-3 6zm0 34l3-4 3 4-3 5z"/>
    <path fill="#fff" stroke="none" opacity=".75" d="M23 21l4-3v6l-4 2zm0 23h3l-2 12h-3z"/>
    <path fill="#b2c8dc" d="M17 62h14v5H16zm16 0h14l1 5H33z"/>`,
  r: `<path fill="#3786ba" d="M11 31h12v17H9zm30 0h12l2 17H41z"/>
    <path fill="#dae7ef" d="M13 31h8v8h-8zm30 0h8v8h-8z"/>
    <path fill="#e05a59" d="M20 32h24v24H20z"/>
    <path fill="#246a9f" d="M22 12h20l3 7v14l-7 5H26l-7-5V19z"/>
    <path fill="#4296c6" d="M20 14l-3-8h7l3 8m17 0l3-8h-7l-3 8"/>
    <path fill="#e2eff5" d="M23 23l9 3 9-3v10l-9 5-9-5z"/>
    <path fill="#82e5f3" d="M23 20h7v5h-7zm11 0h7v5h-7z"/>
    <path fill="#94cfe6" d="M23 39h8v8h-8zm10 0h8v8h-8z"/>
    <path fill="#d4e4ed" d="M24 51h16v7H24z"/>
    <path fill="#2c6d9b" d="M19 57h11v10H17zm15 0h11l2 10H34z"/>
    <path fill="none" d="M27 29h10m-5-2v8m-5 19h10"/>
    <path fill="#fff" stroke="none" opacity=".55" d="M13 33h3v4h-3zm11-19h5v3h-5z"/>`,
  b: `<path fill="#4f9d83" d="M21 38l-8 26h38l-8-26-11-5z"/>
    <path fill="#a7d9c3" d="M29 42h6l6 22H23z"/>
    <path fill="#d9eae5" d="M21 22l5-8h12l5 8v13l-11 9-11-9z"/>
    <path fill="#4c9981" d="M20 24l12-18 12 18-12 5z"/>
    <path fill="#b1f0dc" d="M30 15l2-4 3 6-3 4z"/>
    <path fill="#ffe3a2" d="M24 29h16l-4 6h-8z"/>
    <path fill="#366c63" d="M15 42l7 3-4 12-7-3zm27 3l7-3 3 12-7 3z"/>
    <path fill="none" stroke="#dab670" stroke-width="3" d="M52 29v35"/>
    <circle cx="52" cy="25" r="5" fill="#8ce4cf"/>
    <path fill="#e4b86b" d="M29 50h6v6h-6z"/>
    <path fill="#fff" stroke="none" opacity=".7" d="M24 23l3-3 1 4-4 2zm7 22h2l2 10h-4z"/>`,
  n: `<path fill="#d7a94a" d="M16 61l7-22h21l6 22z"/>
    <path fill="#f0ce78" d="M21 39l-1-17 7-9 10 2 9 14 6 5-4 10-12-3-4 7z"/>
    <path fill="#a77a35" d="M20 24l-3-12 10 6m8-2l1-10 7 14"/>
    <path fill="#6dd6e6" d="M29 25l11 3 2 6-13-2z"/>
    <path fill="#f9e5aa" d="M24 41l9 8-6 12H16z"/>
    <path fill="#a47637" d="M36 44l9 3 3 14H33z"/>
    <path fill="none" d="M44 37h5m-26-9l4 8"/>
    <circle cx="30" cy="40" r="3" fill="#e6edf0"/>
    <path fill="#e4ebed" d="M14 62h17v5H13zm20 0h17l1 5H34z"/>
    <path fill="#fff" stroke="none" opacity=".65" d="M25 23l4-5 3 1-4 6zm-3 24h3l-3 10h-3z"/>`,
  p: `<path fill="#4b8eae" d="M19 43l-5 18h36l-5-18-13-5z"/>
    <path fill="#cfe2ec" d="M23 43l9 7 9-7 3 17H20z"/>
    <path fill="#4e9fbe" d="M22 19l10-5 10 5 3 13-6 10H25l-6-10z"/>
    <path fill="#deedf3" d="M23 20l9-4 9 4-1 8H24z"/>
    <path fill="#f5db83" d="M23 29h18l-3 7H26z"/>
    <path fill="#77d9e4" d="M29 50h6v6h-6z"/>
    <path fill="#c5dce6" d="M14 59h17v7H12zm19 0h17l2 7H33z"/>
    <path fill="#fff" stroke="none" opacity=".65" d="M25 21l5-2v5h-5zm-2 25l3 2-2 8h-3z"/>`
};

const monsters = {
  k: `<path fill="#7f67b1" d="M17 36l-5 22 8 7h24l8-7-5-22-15-7z"/>
    <path fill="#ad8fd2" d="M21 43l11-5 11 5 2 18H19z"/>
    <path fill="#9680c4" d="M17 21l9-8h13l9 8-3 19-13 7-14-7z"/>
    <path fill="#e5c885" d="M21 20l-7-4-3-11 10 7 6 6m14 2l8-4 3-11-11 7-5 6"/>
    <path fill="#ffe2a0" d="M23 26l7 3-2 5-6-2zm18 0l-7 3 2 5 6-2z"/>
    <path fill="none" d="M26 38q6 5 12 0"/>
    <path fill="#c3a9dd" stroke="none" d="M22 21l5-4h5l-6 5zm0 26l6-3-3 11h-5z"/>
    <path fill="#e3c885" d="M29 50h6l2 7h-10z"/>
    <path fill="#725c9b" d="M14 61h16v6H12zm20 0h16l2 6H34z"/>`,
  q: `<path fill="#9e5f98" d="M22 35L6 24l2 24 13-2m22-11l15-11-2 24-13-2"/>
    <path fill="#d494bb" d="M21 38L9 30l3 12 9-1m22-3l12-8-3 12-9-1"/>
    <path fill="#a85e9c" d="M22 37l-6 26h32l-6-26-10-5z"/>
    <path fill="#dda6c9" d="M26 44h12l5 19H21z"/>
    <path fill="#bd7aaf" d="M20 20l12-8 12 8-1 18-11 8-11-8z"/>
    <path fill="#f2d18b" d="M22 19L20 7l9 8 3-11 4 11 9-8-3 12-10 4z"/>
    <path fill="#fff0bd" d="M24 27l7 3-4 5-4-3zm16 0l-7 3 4 5 4-3z"/>
    <path fill="none" d="M28 38q4 3 8 0"/>
    <path fill="#a65e9b" d="M16 62h15v5H14zm17 0h15l2 5H33z"/>
    <path fill="#f3c6df" stroke="none" d="M23 21l6-4v5l-5 2zm3 27h3l-3 10h-3z"/>`,
  r: `<path fill="#64878d" d="M13 35l-7 7 4 16 11-2h22l11 2 4-16-7-7z"/>
    <path fill="#8da6aa" d="M17 27l7-9h16l8 9-1 30-8 8H25l-9-8z"/>
    <path fill="#66878d" d="M17 26l-3-14h9v7h6V9h8v10h6v-7h8l-4 14z"/>
    <path fill="#ffe399" d="M21 31h8v7h-8zm14 0h8v7h-8z"/>
    <path fill="#c5d4cc" d="M26 45h12v7H26z"/>
    <path fill="none" stroke="#4d6d75" d="M20 42l5 4-4 8m23-12l-5 4 4 8m-11 1v8"/>
    <path fill="#6c9095" d="M13 60h17v7H11zm21 0h17l2 7H34z"/>
    <path fill="#c5d8d6" stroke="none" d="M20 27l4-5h5v4l-5 3zm-9 17h3v7h-3z"/>`,
  b: `<path fill="#548d8b" d="M19 42Q4 47 12 61q4 4 8-1l4-8m19-10q15 5 7 19-4 4-8-1l-4-8"/>
    <path fill="#85b5a7" d="M24 42q-6 6-6 18l-5 6h16l3-8 3 8h16l-5-6q0-12-6-18z"/>
    <path fill="#71aaa0" d="M20 20q1-10 12-10t12 10l-1 19-11 10-11-10z"/>
    <path fill="#4f8883" d="M25 13l-7-6m21 6l7-6"/>
    <circle cx="17" cy="6" r="3" fill="#cfda9e"/>
    <circle cx="47" cy="6" r="3" fill="#cfda9e"/>
    <path fill="#fce1a2" d="M23 26l8 2-4 7-5-3zm18 0l-8 2 4 7 5-3z"/>
    <path fill="none" d="M29 39q3 3 6 0m-11 9l-3 11m19-11l3 11"/>
    <path fill="#b8d7bd" stroke="none" d="M23 20q2-6 8-6l-2 5-5 5zm3 27h3l-2 9h-3z"/>`,
  n: `<path fill="#ae8553" d="M39 44q14-1 17-13 7 22-8 28l-11-1z"/>
    <path fill="#c49a5c" d="M18 62l5-20 14-8 10 10-5 18z"/>
    <path fill="#d5ad71" d="M20 36l1-16 9-8 13 5 9 14-4 9-14-1-5 9z"/>
    <path fill="#8c7351" d="M22 20l-3-10 11 5m4-1l4-8 5 13"/>
    <path fill="#ffdf90" d="M29 23l10 2-4 8-7-3z"/>
    <circle cx="46" cy="30" r="1.6" fill="#263749" stroke="none"/>
    <path fill="none" d="M40 36h9m-24 8l7 6"/>
    <path fill="#ecd4a2" d="M26 49l9-7 4 16H24z"/>
    <path fill="#9b7e51" d="M17 61h15v6H15zm18 0h14l1 7H35z"/>
    <path fill="#efca87" stroke="none" d="M25 20l5-4 4 1-6 5zm-2 28h3l-3 9h-3z"/>`,
  p: `<path fill="#6da785" d="M17 32l-3 22 6 9h24l6-9-3-22-15-8z"/>
    <path fill="#81b895" d="M20 28l-5-12 12 5h10l12-5-5 12 3 15-7 9H24l-7-9z"/>
    <path fill="#b6d4a2" d="M24 48h16l3 13H21z"/>
    <path fill="#ffedb9" d="M22 31h8v8h-8zm12 0h8v8h-8z"/>
    <circle cx="27" cy="35" r="1.8" fill="#253c43" stroke="none"/>
    <circle cx="37" cy="35" r="1.8" fill="#253c43" stroke="none"/>
    <path fill="none" d="M27 44q5 4 10 0"/>
    <path fill="#5c9175" d="M13 60h17v7H11zm21 0h17l2 7H34z"/>
    <path fill="#b9d8af" stroke="none" d="M22 27l5-3h3l-2 4-6 2zm1 25h3l-2 6h-3z"/>`
};

export function pieceArt(type, color) {
  const artwork = (color === 'w' ? heroes : monsters)[type];
  if (!artwork) return '';
  return `<svg class="piece-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 72" aria-hidden="true" focusable="false"><ellipse cx="32" cy="67" rx="23" ry="4" fill="#183b43" opacity=".16"/><g stroke="#20394a" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">${artwork}</g></svg>`;
}

export const heroEmblem = () => pieceArt('k', 'w');
export const monsterEmblem = () => pieceArt('k', 'b');
