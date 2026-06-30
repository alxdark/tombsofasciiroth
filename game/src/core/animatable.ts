import type { Cell } from "./cell.js";
import type { GameEvent } from "./event.ts";

export interface Animatable {
    onFrame(event: GameEvent, cell: Cell, frame: number): void;
    randomSeed(): boolean;
}

export function isAnimatable(p: unknown): p is Animatable {
    return p != null && typeof (p as Animatable).onFrame === 'function' && typeof (p as Animatable).randomSeed === 'function';
}