import { useSyncExternalStore } from "react";

export type HeadphonePose = {
  rx?: number;
  ry?: number;
  rz?: number;
  scale?: number;
  fx?: number;
  fy?: number;
  opacity?: number;
  light?: number;
  color?: string;
};

export type HeadphoneSlot = HeadphonePose;

export type HeadphoneCard = HeadphonePose & { still?: boolean };

const listeners = new Set<() => void>();

export const headphoneState = { color: 0, spin: 0, shown: 0, loaded: false };

export const setHeadphonesLoaded = (loaded: boolean) => {
  if (headphoneState.loaded === loaded) return;
  headphoneState.loaded = loaded;
  listeners.forEach((listen) => listen());
};

export const setHeadphoneColor = (index: number) => {
  if (headphoneState.color === index) return;
  headphoneState.color = index;
  headphoneState.spin = 1;
  listeners.forEach((listen) => listen());
};

const subscribe = (listen: () => void) => {
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
  };
};

export const useHeadphoneColor = () => useSyncExternalStore(subscribe, () => headphoneState.color, () => 0);

export const useHeadphonesLoaded = () => useSyncExternalStore(subscribe, () => headphoneState.loaded, () => false);

export const headphoneSlot =(slot: HeadphoneSlot) => ({ "data-hp": JSON.stringify(slot) });

export const headphoneCard = (card: HeadphoneCard) => ({ "data-hp-card": JSON.stringify(card) });
