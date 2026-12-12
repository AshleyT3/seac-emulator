/**
 * How long SEAC took over each instruction, so that it can be shown at its real speed.
 *
 * These are the average times for the acoustic memory, with memory access included.
 * A word there had to come around to the end of its tank before it could be used.
 *
 * Source: NBS Circular 551, chapter 1, table 2, page 26.
 */

import { Operation } from "./instruction.ts";

const MILLISECONDS: ReadonlyMap<number, number> = new Map([
    [Operation.CompareAlgebraic, 0.7],
    [Operation.CompareAbsolute, 0.7],
    [Operation.CompareEqual, 0.7],
    [Operation.File, 0.52],
    [Operation.MultiplyHigh, 2.98],
    [Operation.MultiplyRounded, 2.98],
    [Operation.MultiplyLow, 2.98],
    [Operation.Divide, 2.98],
]);

/** Addition, subtraction, logic and clear all took this long. */
const USUAL_MILLISECONDS = 0.86;

/** The time for one instruction, not counting the wait for an input or output unit. */
export function millisecondsFor(operation: number): number {
    return MILLISECONDS.get(operation) ?? USUAL_MILLISECONDS;
}
