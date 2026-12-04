/**
 * How the hero bottle's closure is shown: see-through, and how far it has been
 * screwed on (0 = lifted clear of the thread, 1 = seated).
 */

import { create } from 'zustand';

/** Seconds for a full application from lifted to seated. */
export const APPLY_SECONDS = 5;

interface ClosureViewState {
  xray: boolean;
  progress: number;
  playing: boolean;
  setXray: (xray: boolean) => void;
  setProgress: (progress: number) => void;
  /** Lift the closure and screw it on from the top of the thread. */
  play: () => void;
  pause: () => void;
  /** Seat the closure and stop. */
  reset: () => void;
}

export const useClosureView = create<ClosureViewState>()((set) => ({
  xray: false,
  progress: 1,
  playing: false,
  setXray: (xray) => set({ xray }),
  setProgress: (progress) => set({ progress: Math.min(1, Math.max(0, progress)), playing: false }),
  play: () => set((s) => ({ playing: true, progress: s.progress >= 1 ? 0 : s.progress })),
  pause: () => set({ playing: false }),
  reset: () => set({ progress: 1, playing: false }),
}));
