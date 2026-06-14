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

/** @typedef {function(): void} VoidFn */
/** @typedef {function(Player): void} PlayerFn */
/** @typedef {function(Player): void} InventoryFn */
/** @typedef {function(Agent): void} FlagsFn */
/** @typedef {function(Cell): void} CellFn */
/** @typedef {function(Cell, string): void} MessageFn */
/** @typedef {function(string): void} ModalFn */

class Events {
  _gamePaused: Array<() => void>;
  _gameResumed: Array<() => void>;
  _playerChanged: Array<(p: Player) => void>;
  _inventoryChanged: Array<(p: PlayerBag) => void>;
  _flagsChanged: Array<(a: Agent) => void>;
  _cellChanged: Array<(c: Cell) => void>;
  _message: Array<(c: Cell, s: string) => void>;
  _modalMessage: Array<(s: string) => void>;
  _clearCell: Array<(c: Cell) => void>;
  _clearCurrentCell: Array<() => void>;
  _clearAllCells: Array<() => void>;
  _handleInventoryMessaging: Array<() => void>;
  _handleModalMessage: Array<() => void>;
  _fallThrough: Array<(n1: number, n2: number) => void>;
  _scrollPage: Array<(s1: string, s2: string) => void>;
  constructor() {
    this._gamePaused = [];
    this._gameResumed = [];
    this._playerChanged = [];
    this._inventoryChanged = [];
    this._flagsChanged = [];
    this._cellChanged = [];
    this._message = [];
    this._modalMessage = [];
    this._clearCell = [];
    this._clearCurrentCell = [];
    this._clearAllCells = [];
    this._handleInventoryMessaging = [];
    this._handleModalMessage = [];
    this._fallThrough = [];
    this._scrollPage = [];
  }

  // ── Registration ──────────────────────────────────────────────────────────

  onGamePaused(fn: () => void) {
    this._gamePaused.push(fn);
  }
  onGameResumed(fn: () => void) {
    this._gameResumed.push(fn);
  }
  onPlayerChanged(fn: (p: Player) => void) {
    this._playerChanged.push(fn);
  }
  onInventoryChanged(fn: (p: PlayerBag) => void) {
    this._inventoryChanged.push(fn);
  }
  onFlagsChanged(fn: (a: Agent) => void) {
    this._flagsChanged.push(fn);
  }
  onCellChanged(fn: (c: Cell) => void) {
    this._cellChanged.push(fn);
  }
  onMessage(fn: (c: Cell, s: string) => void) {
    this._message.push(fn);
  }
  onModalMessage(fn: (s: string) => void) {
    this._modalMessage.push(fn);
  }
  onScrollPage(fn: (s1: string, s2: string) => void) {
    this._scrollPage.push(fn);
  }
  onClearCell(fn: (c: Cell) => void) {
    this._clearCell.push(fn);
  }
  onClearCurrentCell(fn: () => void) {
    this._clearCurrentCell.push(fn);
  }
  onClearAllCells(fn: () => void) {
    this._clearAllCells.push(fn);
  }
  onHandleInventoryMessaging(fn: () => void) {
    this._handleInventoryMessaging.push(fn);
  }
  onHandleModalMessage(fn: () => void) {
    this._handleModalMessage.push(fn);
  }
  onFallThrough(fn: (n1: number, n2: number) => void) {
    this._fallThrough.push(fn);
  }
  fireGamePaused() {
    for (const fn of this._gamePaused) fn();
  }
  fireGameResumed() {
    for (const fn of this._gameResumed) fn();
  }
  firePlayerChanged(player: Player) {
    for (const fn of this._playerChanged) fn(player);
  }
  fireInventoryChanged(bag: PlayerBag) {
    for (const fn of this._inventoryChanged) fn(bag);
  }
  fireFlagsChanged(agent: Agent) {
    for (const fn of this._flagsChanged) fn(agent);
  }
  fireMessage(cell: Cell, message: string) {
    for (const fn of this._message) fn(cell, message);
  }
  fireModalMessage(message: string) {
    for (const fn of this._modalMessage) fn(message);
  }
  fireScrollPage(url: string, title: string) {
    for (const fn of this._scrollPage) fn(url, title);
  }
  fireHandleInventoryMessaging() {
    for (const fn of this._handleInventoryMessaging) fn();
  }
  fireClearCurrentCell() {
    for (const fn of this._clearCurrentCell) fn();
  }
  fireClearCell(cell: Cell) {
    for (const fn of this._clearCell) fn(cell);
  }
  fireHideAllMessages() {
    for (const fn of this._clearAllCells) fn();
  }
  fireHandleModalMessage() {
    for (const fn of this._handleModalMessage) fn();
  }
  fireFallThrough(x: number, y: number) {
    for (const fn of this._fallThrough) fn(x, y);
  }
  /** Remove all listeners. Useful in tests and on game teardown. */
  reset() {
    this._gamePaused = [];
    this._gameResumed = [];
    this._playerChanged = [];
    this._inventoryChanged = [];
    this._flagsChanged = [];
    this._cellChanged = [];
    this._message = [];
    this._modalMessage = [];
    this._clearCell = [];
    this._clearCurrentCell = [];
    this._clearAllCells = [];
    this._handleInventoryMessaging = [];
    this._handleModalMessage = [];
    this._fallThrough = [];
    this._scrollPage = [];
  }
}

/** Global event bus singleton. */
export const events = new Events();
