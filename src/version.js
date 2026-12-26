// Version affichée dans le jeu : celle de package.json, posée par build.mjs. Les outils de test, assemblés sans elle, montrent « dev ».
/* global __VERSION__, __DATE__ */
export const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev', DATE = typeof __DATE__ === 'string' ? __DATE__ : '';
