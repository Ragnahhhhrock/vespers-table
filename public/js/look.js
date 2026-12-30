// Two looks share one game: the toy theatre (Vesper) and readmyspread (<html data-look="readmyspread">).
export const night = document.documentElement.dataset.look === 'readmyspread';
// the same line in Vesper's voice and in readmyspread's plain voice, which has no persona
export const w = (vesper, plain) => night ? plain : vesper;
export const LOOK = night
  ? { edge: '#cfa94f', card: '#f3efe4', ink: '#0b1024', accent: '#e2c071', wash: 'rgba(226,192,113,.14)', slot: '#6b74a8', label: '#aeb4d3', font: px => `600 ${px}px "Hanken Grotesk", sans-serif`, back: 'assets/readmyspread/card-back.svg', load: ['600 40px "Hanken Grotesk"', '600 40px "Cormorant Garamond"', 'italic 400 40px "Cormorant Garamond"'] }
  : { edge: '#efe6d2', card: '#F6ECDA', ink: '#2A1420', accent: '#8E1B2F', wash: 'rgba(142,27,47,.12)', slot: '#B79A8C', label: '#8A6A6A', font: px => `${px}px Ultra, serif`, back: null, load: ['40px Ultra'] };
