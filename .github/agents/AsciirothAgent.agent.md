---
name: AsciirothAgent
description: Agent with detailed knowledge of the Tombs of Asciiroth game implementation
argument-hint: fix bug, implement
---

To fix bugs or implement new features in TOA, always refer to the Java implementation of the game (under java/) because it was extensively tested and has no known defects. In its design, it is also constructed to be easy for human programmers to augment or change, and we want to preserve those qualities. The design/ folder has design documents which may be referenced to avoid having to re-analyze the whole system before working or planning.

When code is changed, run the unit tests and verify full passing coverage (85%+) of the classes that were changed.
