// Icônes d'écran d'accueil (GitHub Pages) : node tools/icone.mjs, écrit docs/icone-{180,192,512}.png
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/opt/node-tools/')('playwright'); mkdirSync('docs', { recursive: true });
const rays = Array.from({ length: 12 }, (_, i) => { const a = (i * 30 * Math.PI) / 180, b = a + 0.262, p = (t) => `${256 + Math.cos(t) * 460} ${270 + Math.sin(t) * 460}`; return `<path d="M256 270L${p(a)}L${p(b)}Z" fill="#2f7bff"/>`; }).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1558e0"/>${rays}<circle cx="256" cy="270" r="150" fill="#6ba6ff" opacity=".55"/>
<g transform="translate(256 262) scale(1.42) translate(-180 -64)"><g stroke="#141a33" stroke-width="6" stroke-linejoin="round">
<path d="M180 60C120 26 66 34 34 58C50 62 55 72 53 84C70 79 84 86 88 98C104 90 120 94 128 108H232C240 94 256 90 272 98C276 86 290 79 307 84C305 72 310 62 326 58C294 34 240 26 180 60Z" fill="#fff"/>
<path d="M180 76C140 50 96 50 68 62C82 66 88 74 88 84C104 80 118 84 128 96H232C242 84 256 80 272 84C272 74 278 66 292 62C264 50 220 50 180 76Z" fill="#bcd6ff" stroke-width="0"/></g>
<g transform="translate(180 64) scale(1.5) translate(-180 -64)" stroke="#141a33" stroke-width="5" stroke-linejoin="round"><path d="M136 22Q160 26 180 12Q200 26 224 22V66C224 92 204 106 180 116C156 106 136 92 136 66Z" fill="#f2b63c"/><path d="M146 32Q163 34 180 24Q197 34 214 32V66C214 85 199 96 180 104C161 96 146 85 146 66Z" fill="#0b3fbf" stroke-width="3.5"/>
<g fill="none" stroke-linecap="round"><path d="M160 60L180 43L200 60M160 80L180 63L200 80" stroke-width="16"/><path d="M160 60L180 43L200 60M160 80L180 63L200 80" stroke="#fff" stroke-width="8.5"/></g></g></g></svg>`;
const b = await chromium.launch(); for (const s of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: s, height: s }, deviceScaleFactor: 1 }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`); await p.screenshot({ path: `docs/icone-${s}.png` }); } await b.close();
