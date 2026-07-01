/**
 * Typed publish/subscribe event bus used to decouple the game model from the
 * view. Mirrors the Java Events singleton, simplified to plain callbacks.
 *
 * There are six event channels:
 *   game      — game lifecycle (paused, resumed)
 *   player    — player stats changed
 *   inventory — player bag changed
 *   flags     — an agent's flags changed
 *   cell      — a board cell's visual state changed
 *   message   — messages displayed to the player
 *
 * All channels support multiple subscribers.
 */

import { Agent } from "./agent";
import { Cell } from "./cell";
import { Player, PlayerBag } from "./player";

class Events {
  #gamePaused: Array<() => void>;
  #gameResumed: Array<() => void>;
  #playerChanged: Array<(p: Player) => void>;
  #inventoryChanged: Array<(p: PlayerBag) => void>;
  #flagsChanged: Array<(a: Agent) => void>;
  #cellChanged: Array<(c: Cell) => void>;
  #message: Array<(c: Cell, s: string) => void>;
  #modalMessage: Array<(s: string) => void>;
  #clearCell: Array<(c: Cell) => void>;
  #clearCurrentCell: Array<() => void>;
  #clearAllCells: Array<() => void>;
  #handleInventoryMessaging: Array<() => void>;
  #handleModalMessage: Array<() => void>;
  #fallThrough: Array<(n1: number, n2: number) => void>;
  #scrollPage: Array<(s1: string, s2: string) => void>;
  constructor() {
    this.#gamePaused = [];
    this.#gameResumed = [];
    this.#playerChanged = [];
    this.#inventoryChanged = [];
    this.#flagsChanged = [];
    this.#cellChanged = [];
    this.#message = [];
    this.#modalMessage = [];
    this.#clearCell = [];
    this.#clearCurrentCell = [];
    this.#clearAllCells = [];
    this.#handleInventoryMessaging = [];
    this.#handleModalMessage = [];
    this.#fallThrough = [];
    this.#scrollPage = [];
  }

  // ── Registration ──────────────────────────────────────────────────────────

  onGamePaused(fn: () => void) {
    this.#gamePaused.push(fn);
  }
  onGameResumed(fn: () => void) {
    this.#gameResumed.push(fn);
  }
  onPlayerChanged(fn: (p: Player) => void) {
    this.#playerChanged.push(fn);
  }
  onInventoryChanged(fn: (p: PlayerBag) => void) {
    this.#inventoryChanged.push(fn);
  }
  onFlagsChanged(fn: (a: Agent) => void) {
    this.#flagsChanged.push(fn);
  }
  onCellChanged(fn: (c: Cell) => void) {
    this.#cellChanged.push(fn);
  }
  onMessage(fn: (c: Cell, s: string) => void) {
    this.#message.push(fn);
  }
  onModalMessage(fn: (s: string) => void) {
    this.#modalMessage.push(fn);
  }
  onScrollPage(fn: (s1: string, s2: string) => void) {
    this.#scrollPage.push(fn);
  }
  onClearCell(fn: (c: Cell) => void) {
    this.#clearCell.push(fn);
  }
  onClearCurrentCell(fn: () => void) {
    this.#clearCurrentCell.push(fn);
  }
  onClearAllCells(fn: () => void) {
    this.#clearAllCells.push(fn);
  }
  onHandleInventoryMessaging(fn: () => void) {
    this.#handleInventoryMessaging.push(fn);
  }
  onHandleModalMessage(fn: () => void) {
    this.#handleModalMessage.push(fn);
  }
  onFallThrough(fn: (n1: number, n2: number) => void) {
    this.#fallThrough.push(fn);
  }
  fireGamePaused() {
    for (const fn of this.#gamePaused) fn();
  }
  fireGameResumed() {
    for (const fn of this.#gameResumed) fn();
  }
  firePlayerChanged(player: Player) {
    for (const fn of this.#playerChanged) fn(player);
  }
  fireInventoryChanged(bag: PlayerBag) {
    for (const fn of this.#inventoryChanged) fn(bag);
  }
  fireFlagsChanged(agent: Agent) {
    for (const fn of this.#flagsChanged) fn(agent);
  }
  fireMessage(cell: Cell, message: string) {
    for (const fn of this.#message) fn(cell, message);
  }
  fireModalMessage(message: string) {
    for (const fn of this.#modalMessage) fn(message);
  }
  fireScrollPage(url: string, title: string) {
    for (const fn of this.#scrollPage) fn(url, title);
  }
  fireHandleInventoryMessaging() {
    for (const fn of this.#handleInventoryMessaging) fn();
  }
  fireClearCurrentCell() {
    for (const fn of this.#clearCurrentCell) fn();
  }
  fireClearCell(cell: Cell) {
    for (const fn of this.#clearCell) fn(cell);
  }
  fireHideAllMessages() {
    for (const fn of this.#clearAllCells) fn();
  }
  fireHandleModalMessage() {
    for (const fn of this.#handleModalMessage) fn();
  }
  fireFallThrough(x: number, y: number) {
    for (const fn of this.#fallThrough) fn(x, y);
  }
  /** Remove all listeners. Useful in tests and on game teardown. */
  reset() {
    this.#gamePaused = [];
    this.#gameResumed = [];
    this.#playerChanged = [];
    this.#inventoryChanged = [];
    this.#flagsChanged = [];
    this.#cellChanged = [];
    this.#message = [];
    this.#modalMessage = [];
    this.#clearCell = [];
    this.#clearCurrentCell = [];
    this.#clearAllCells = [];
    this.#handleInventoryMessaging = [];
    this.#handleModalMessage = [];
    this.#fallThrough = [];
    this.#scrollPage = [];
  }
}

/** Global event bus singleton. */
export const events = new Events();
