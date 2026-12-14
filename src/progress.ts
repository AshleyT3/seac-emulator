/** Says how far SEAC has gotten: the instruction in the loop, and what comes next. */

import { Operation } from "./instruction.ts";
import type { Seac } from "./seac.ts";

export interface Progress {
    /** "nothing" after CONTROL CLEAR, before the first instruction. */
    state: "nothing" | "doing" | "done";

    /** Where the instruction came from, or undefined if it did not come from memory. */
    cell: number | undefined;

    /**
     * Where the next instruction will come from. There are two possible cells until a
     * comparison is made. There are none if the INSTRUCTION switch is off NORMAL, because
     * then the next instruction does not come from memory.
     */
    next: number[];

    /** How many of the four phases are finished. */
    phasesDone: number;

    /** Phase 4 has begun, but has to wait for a unit or for the teletype to print. */
    waiting: boolean;
}

/** `printing` is true while the teletype is still typing what SEAC sent it. */
export function progressOf(seac: Seac, printing: boolean = false): Progress {
    const { bus, control, manual } = seac;
    const next = nextCells(seac);

    if (control.source === "nothing") {
        return {
            state: "nothing",
            cell: undefined,
            next,
            phasesDone: 0,
            waiting: false,
        };
    }

    const waiting =
        bus.waiting ||
        (printing &&
            manual.running &&
            control.phase === 1 &&
            bus.instruction.operation === Operation.Output);
    const done = control.phase === 1 && !waiting;

    return {
        state: done ? "done" : "doing",
        cell: control.source === "memory" ? control.cell : undefined,
        next,
        phasesDone: done ? 4 : waiting ? 3 : control.phase - 1,
        waiting,
    };
}

function nextCells({ bus, control, manual }: Seac): number[] {
    const { operation, gamma, delta } = bus.instruction;
    const isComparison =
        operation === Operation.CompareAlgebraic ||
        operation === Operation.CompareAbsolute ||
        operation === Operation.CompareEqual;

    if (manual.instruction !== "NORMAL") {
        return [];
    }
    if (manual.address === "ZERO") {
        return [0];
    }
    // The comparison is made in phase 3.
    if (
        isComparison &&
        (control.phase === 2 || control.phase === 3) &&
        gamma !== delta
    ) {
        return [delta, gamma];
    }
    return [control.addressSelector.nextCell];
}
