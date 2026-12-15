// The practice engine runs outside React (in a requestAnimationFrame loop and global key
// handlers) and keeps its state in plain mutable objects, as the original did. After it
// changes something a screen shows, it calls bump(), and every component that called
// useBus() renders again from that state.
import { useSyncExternalStore } from 'react';

let version = 0;
const subs = new Set();
export function bump() { version++; subs.forEach(f => f()); }
const subscribe = cb => { subs.add(cb); return () => subs.delete(cb); };
const snapshot = () => version;
export function useBus() { return useSyncExternalStore(subscribe, snapshot); }

// DOM nodes the frame loop draws into or writes to every frame (canvases, the bar
// counter, the replay scrubber). Components register them with ref={setRef('name')}.
export const refs = {};
const setters = {};
export const setRef = k => setters[k] || (setters[k] = el => { refs[k] = el; });
