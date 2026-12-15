// Small helpers shared by the app and its screens (from the top of the original src/app.js).
import { EXBYID } from './music.js';

export const exTitle = ex => ex.variant ? `${ex.title} at ${ex.bpm} BPM` : ex.title;
export const exOf = id => EXBYID[id] || null;

// Toasts live outside the React tree, at the end of <body>, exactly as before.
export function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }

export const fmtTime = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const fmtDate = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const fmtWhen = t => { const d = new Date(t), today = dayKey(Date.now()) === dayKey(t); return (today ? 'today' : fmtDate(t)) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
