- [X] “Java's InFlightItem managing its own movement via onFrame (fresh event each call) vs. the JS port using a centralized _advanceProjectile loop that inadvertently shared state across projectiles.” - This should be brought into alignment. InFlightItem is the only effect that does not use onFrame, and its the only class that calls _advanceProjectile loop. The code in that method is largely the code in the Java implementation's onFrame method.

- [X] another type-related flag: isTree (instead of testing for instanceof Tree)

- [ ] Open and Smash show one animation frame per tick (Java shows each symbol for 5 ticks). Not worth changing — the difference is barely perceptible.

- [ ] randomSeed in the animated inferface is probably unnecessary—there's no case where we want the presence of the same piece on the board to be animated lock step with other pieces (though force field could be an exception).