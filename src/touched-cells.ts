/** Remembers which memory cells the current instruction has used, for a display. */

import type { Bus } from "./bus.ts";

export class TouchedCells {
    /** Cells the instruction has read. Getting the instruction itself does not count. */
    readonly read: Set<number> = new Set();
    readonly written: Set<number> = new Set();

    /** The last cell to be written, by this instruction or an earlier one. */
    lastWritten: number | undefined;

    constructor(bus: Bus) {
        bus.watch((event) => {
            // At the end of phase 1, SEAC has a new instruction.
            if (event.kind === "phase" && event.phase === 1) {
                this.read.clear();
                this.written.clear();
            }
            if (event.kind === "transfer") {
                if (event.from.endsWith("memory")) {
                    this.read.add(event.cell);
                } else {
                    this.written.add(event.cell);
                    this.lastWritten = event.cell;
                }
            }
        });
    }
}
