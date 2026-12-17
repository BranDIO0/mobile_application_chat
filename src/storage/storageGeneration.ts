/**
 * Monotonically increasing generation counter incremented on every logout/account wipe.
 * Any asynchronous cache write started before a wipe checks whether the generation
 * still matches before committing, preventing stale data from being re-written after logout.
 */
let generation = 0;

export function getStorageGeneration(): number {
  return generation;
}

export function bumpStorageGeneration(): number {
  generation += 1;
  return generation;
}
