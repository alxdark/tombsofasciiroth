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
 */
export class Targeting {
  _range: number;
  _distance: number;
  _attackPlayer: boolean;
  _fleePlayer: boolean;
  _moveRandom: boolean;
  _trackPlayer: boolean;
  _dodgeBullets: number;
  constructor() {
    this._range = 1;
    this._distance = -1;
    this._attackPlayer = false;
    this._fleePlayer = false;
    this._moveRandom = false;
    this._trackPlayer = false;
    this._dodgeBullets = 0;
  }

  attackPlayer(range: number): Targeting {
    this._attackPlayer = true;
    this._range = range;
    return this;
  }
  fleePlayer(range: number): Targeting {
    this._fleePlayer = true;
    this._range = range;
    return this;
  }
  moveRandomly(): Targeting {
    this._moveRandom = true;
    return this;
  }
  trackPlayer(): Targeting {
    this._trackPlayer = true;
    return this;
  }
  keepDistance(d: number): Targeting {
    this._distance = d;
    return this;
  }
  dodgeBullets(pct: number): Targeting {
    this._dodgeBullets = pct;
    return this;
  }
}

export function getDistance(cell1: Cell, cell2: Cell) {
  const dx = cell2.x - cell1.x;
  const dy = cell2.y - cell1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function getDirectionToCell(origin: Cell, target: Cell) {
  if (!target) return null;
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
  if (from.terrain && !from.terrain.canExit(agent, from, dir)) return false;

  const isAttackingPlayer = targeting._attackPlayer && next.agent?.is?.(PLAYER);
  if (!next.canEnter(from, agent, dir, isAttackingPlayer)) {
    return false;
  }
  if (targeting._dodgeBullets > 0) {
    const playerCell = board.getCurrentCell();
    if (
      playerCell &&
      isStraightPath(next, playerCell) &&
      Math.random() * 100 < targeting._dodgeBullets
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
  if (targetCell == null) {
    targetCell = board.getAdjacentCell(cell.x, cell.y, direction);
    if (targetCell == null) {
      return null;
    }
  }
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
  if (targeting._attackPlayer && agent.is(CARNIVORE)) {
    board.visitRange(agentCell, targeting._range, false, (cell, _dist) => {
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
    (targeting._attackPlayer || targeting._fleePlayer) &&
    playerCell
  ) {
    playerDist = getDistance(agentCell, playerCell);
    if (playerDist <= targeting._range) targetCell = playerCell;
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
      (targeting._fleePlayer ||
        (targeting._distance >= 0 && distToTarget <= targeting._distance))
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

  if (targeting._trackPlayer) {
    const dir = findBreadcrumbDirection(board, agentCell, agent, targeting);
    if (dir) return dir;
  }

  if (targeting._moveRandom) {
    for (let i = 0; i < 6; i++) {
      const d = getRandomDirection();
      if (isMoveViable(board, agentCell, agent, d, targeting)) return d;
    }
  }
  return null;
}
