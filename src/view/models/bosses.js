import { Atelier } from './props.js';
export function buildBoss() { return new Atelier().rbox(1, 1, 1, 0.1, { y: 0.5 }).build(); }
