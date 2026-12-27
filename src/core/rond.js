// Des nombres qu'on calcule de tête.
export const rond = (v) => { v = Math.max(1, v); return v < 12 ? Math.round(v) : v < 100 ? Math.round(v / 5) * 5 : v < 300 ? Math.round(v / 10) * 10 : v < 1000 ? Math.round(v / 50) * 50 : Math.round(v / 100) * 100; };
