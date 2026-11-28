import { create } from 'zustand';
import { tunable, type Tunable } from './config';

/** Live copy of the tunable values. Only the dev panel ever writes to it. */
export const useTuning = create<Tunable>()(() => structuredClone(tunable));
export const tuning = () => useTuning.getState();
