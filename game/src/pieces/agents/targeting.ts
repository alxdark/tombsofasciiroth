import { Agent } from "../../core/agent.ts";
import { Board } from "../../core/board.ts";
import { Cell } from "../../core/cell.ts";
import {
  ADJ_DIRECTIONS,
  Direction,
  EAST,
  NORTH,
  NORTHEAST,
  NORTHWEST,
  SOUTH,
  SOUTHEAST,
  SOUTHWEST,
  WEST,
} from "../../core/direction.ts";
import { CARNIVORE, PLAYER } from "../../core/flags.ts";

const LEFT_FIRST = [-1, 1, -2, 2, -3, 3];
const RIGHT_FIRST = [1, -1, 2, -2, 3, -3];

/**
 * Targeting — describes how an agent chooses a movement or attack direction.
 * Mirrors the Java Targeting parameter object / builder pattern.
 *
 * Builder methods set up the targeting; read properties expose the result.
 * The naming asymmetry (attackPlayer() method vs attacksPlayer property) avoids
 * a conflict between the builder method and its backing field.
 */
export class Targeting {
  #range: number;
  #distance: number;
  #attacksPlayer: boolean;
  #fleesPlayer: boolean;
  #movesRandom: boolean;
  #tracksPlayer: boolean;
  #bulletDodgePct: number;

  constructor() {
    this.#range = 1;
    this.#distance = -1;
    this.#attacksPlayer = false;
    this.#fleesPlayer = false;
    this.#movesRandom = false;
    this.#tracksPlayer = false;
    this.#bulletDodgePct = 0;
  }

  get range(): number { return this.#range; }
  get distance(): number { return this.#distance; }
  get attacksPlayer(): boolean { return this.#attacksPlayer; }
  get fleesPlayer(): boolean { return this.#fleesPlayer; }
  get movesRandom(): boolean { return this.#movesRandom; }
  get tracksPlayer(): boolean { return this.#tracksPlayer; }
  get bulletDodgePct(): number { return this.#bulletDodgePct; }

  attackPlayer(range: number): Targeting {
    this.#attacksPlayer = true;
    this.#range = range;
    return this;
  }
  fleePlayer(range: number): Targeting {
    this.#fleesPlayer = true;
    this.#range = range;
    return this;
  }
  moveRandomly(): Targeting {
    this.#movesRandom = true;
    return this;
  }
  trackPlayer(): Targeting {
    this.#tracksPlayer = true;
    return this;
  }
  keepDistance(d: number): Targeting {
    this.#distance = d;
    return this;
  }
  dodgeBullets(pct: number): Targeting {
    this.#bulletDodgePct = pct;
    return this;
  }
}

export function getDistance(cell1: Cell, cell2: Cell) {
  const dx = cell2.x - cell1.x;
  const dy = cell2.y - cell1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function getDirectionToCell(origin: Cell, target: Cell) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  if (dx === 0 && dy === 0) return null;
  // Mirrors Java AgentUtils.getDirectionToCell — compare signs of dx/dy
  if (dx === 0 && dy < 0) return NORTH;
  if (dx === 0 && dy > 0) return SOUTH;
  if (dx > 0 && dy === 0) return EAST;
  if (dx < 0 && dy === 0) return WEST;
  if (dx < 0 && dy < 0) return NORTHWEST;
  if (dx > 0 && dy > 0) return SOUTHEAST;
  if (dx > 0 && dy < 0) return NORTHEAST;
  return SOUTHWEST;
}

function isStraightPath(cell1: Cell, cell2: Cell) {
  const d = getDistance(cell1, cell2);
  if (d <= 1) return false;
  return (
    cell1.x === cell2.x ||
    cell1.y === cell2.y ||
    cell1.x - cell2.x === cell1.y - cell2.y
  );
}

function getDirectionAtOffset(dir: Direction, offset: number): Direction | null {
  const idx = ADJ_DIRECTIONS.indexOf(dir);
  if (idx === -1) {
    return null;
  }
  const n = ADJ_DIRECTIONS.length;
  return ADJ_DIRECTIONS[(((idx + offset) % n) + n) % n];
}

function isMoveViable(board: Board, from: Cell, agent: Agent, dir: Direction, targeting: Targeting): boolean {
  const next = board.getAdjacentCell(from.x, from.y, dir);
  if (!next) {
    return false;
  }
  if (!from.terrain.canExit(agent, from, dir)) return false;

  const isAttackingPlayer = targeting.attacksPlayer && next.agent?.is(PLAYER);
  if (!next.canEnter(from, agent, dir, isAttackingPlayer)) {
    return false;
  }
  if (targeting.bulletDodgePct > 0) {
    const playerCell = board.getCurrentCell();
    if (
      playerCell &&
      isStraightPath(next, playerCell) &&
      Math.random() * 100 < targeting.bulletDodgePct
    ) {
      return false;
    }
  }

  return true;
}

function findBreadcrumbDirection(board: Board, agentCell: Cell, agent: Agent, targeting: Targeting): Direction | null {
  let best = null;
  for (const dir of ADJ_DIRECTIONS) {
    const cell = board.getAdjacentCell(agentCell.x, agentCell.y, dir);
    if (
      cell &&
      cell.visited > 0 &&
      (best === null || cell.visited > best.visited)
    ) {
      best = cell;
    }
  }
  if (!best) return null;
  const dir = getDirectionToCell(agentCell, best);
  return dir && isMoveViable(board, agentCell, agent, dir, targeting)
    ? dir
    : null;
}

export function findPathInDirection(
  board: Board,
  cell: Cell,
  agent: Agent,
  targetCell: Cell | null,
  direction: Direction,
  targeting: Targeting,
): Direction | null {
  if (isMoveViable(board, cell, agent, direction, targeting)) {
    return direction;
  }
  const adjustments = Math.random() < 0.5 ? LEFT_FIRST : RIGHT_FIRST;
  for (const adj of adjustments) {
    const sideways = getDirectionAtOffset(direction, adj);
    if (
      sideways &&
      isMoveViable(board, cell, agent, sideways, targeting)
    ) {
      return sideways;
    }
  }
  return null;
}

export function getRandomDirection() {
  return ADJ_DIRECTIONS[Math.floor(Math.random() * ADJ_DIRECTIONS.length)];
}

/**
 * Determine the direction an agent should move given its targeting spec.
 * Returns a Direction or null if no move is possible.
 */
export function findPathToTarget(board: Board, agentCell: Cell, agent: Agent, targeting: Targeting) {
  const playerCell = board.getCurrentCell();
  let targetCell = null;

  // Carnivores prefer meat over the player — mirrors Java's TargetingVisitor priority.
  if (targeting.attacksPlayer && agent.is(CARNIVORE)) {
    board.visitRange(agentCell, targeting.range, false, (cell, _dist) => {
      if (!cell.isBagEmpty && cell.containsMeat()) {
        targetCell = cell;
        return false;
      }
      return true;
    });
  }

  let playerDist = -1;
  if (
    targetCell == null &&
    (targeting.attacksPlayer || targeting.fleesPlayer) &&
    playerCell
  ) {
    playerDist = getDistance(agentCell, playerCell);
    if (playerDist <= targeting.range) targetCell = playerCell;
  }

  if (targetCell != null) {
    let dir = getDirectionToCell(agentCell, targetCell);
    const distToTarget =
      targetCell === playerCell
        ? playerDist
        : getDistance(agentCell, targetCell);
    // Flee: reverse direction; keepDistance: also reverse when too close
    if (
      dir &&
      (targeting.fleesPlayer ||
        (targeting.distance >= 0 && distToTarget <= targeting.distance))
    ) {
      dir = getDirectionAtOffset(dir, 4); // +4 = opposite direction in 8-compass
    }
    if (dir) {
      const found = findPathInDirection(
        board,
        agentCell,
        agent,
        targetCell,
        dir,
        targeting,
      );
      if (found) return found;
    }
  }

  if (targeting.tracksPlayer) {
    const dir = findBreadcrumbDirection(board, agentCell, agent, targeting);
    if (dir) return dir;
  }

  if (targeting.movesRandom) {
    for (let i = 0; i < 6; i++) {
      const d = getRandomDirection();
      if (isMoveViable(board, agentCell, agent, d, targeting)) return d;
    }
  }
  return null;
}
