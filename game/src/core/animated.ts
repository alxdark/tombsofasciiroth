import type { Cell } from "./cell.ts";
import type { GameEvent } from "./event.ts";

export interface Animated {
    onFrame(event: GameEvent, cell: Cell, frame: number): void;
    randomSeed(): boolean;
}

export function isAnimated(p: unknown): p is Animated {
    return p != null && typeof (p as Animated).onFrame === 'function' && typeof (p as Animated).randomSeed === 'function';
}