/**
 * Enum-like state constants used by terrain that has an on/off condition:
 * Door (open/closed), Gate (open/closed), Switch (on/off), etc.
 *
 * Mirrors State.java exactly. Serialized to lowercase strings "on"/"off"/"unknown".
 */

export class State {
  name: string;
  constructor(name: string) {
    this.name = name;
  }

  isOn(): boolean {
    return this === ON;
  }

  isOff(): boolean {
    return this === OFF;
  }

  isUnknown(): boolean {
    return this === UNKNOWN;
  }

  /** Return the opposite of this state (ON↔OFF; UNKNOWN stays UNKNOWN). */
  opposite(): State {
    if (this === ON) return OFF;
    if (this === OFF) return ON;
    return UNKNOWN;
  }

  toString(): string {
    return this.name;
  }
}

export const ON = new State("on");
export const OFF = new State("off");
export const UNKNOWN = new State("unknown");

/** Parse a state string (case-insensitive) to a State constant. */
export function stateFromString(str: string): State {
  switch (str?.toLowerCase()) {
    case "on":
      return ON;
    case "off":
      return OFF;
    default:
      return UNKNOWN;
  }
}
