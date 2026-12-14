/** Follows a few memory cells that mean something to the person running a program. */

import type { Bus } from "./bus.ts";
import type { Word } from "./word.ts";

export interface WatchedCell {
    cell: number;
    name: string;
    /**
     * A count is shown in decimal. A secret is covered, and what was in it before is shown.
     * Anything else is shown in hexadecimal.
     */
    kind?: "count" | "secret";
    /** What the numbers 0, 1 and so on stand for. */
    meanings?: readonly string[];
}

/** What SEAC has put in a cell. Both words are undefined until it has put one there. */
export interface Contents {
    now: Word | undefined;
    before: Word | undefined;
    /** How many times SEAC has put a word there. */
    changes: number;
}

const NOTHING: Contents = { now: undefined, before: undefined, changes: 0 };

export class WatchedCells {
    #contents: Map<number, Contents> = new Map();

    constructor(bus: Bus) {
        bus.watch((event) => {
            // Reading in a program puts words in these cells too, but they mean nothing yet.
            if (event.kind === "transfer" && event.from === "arithmetic unit") {
                const contents = this.#contents.get(event.cell);

                if (contents !== undefined) {
                    contents.before = contents.now;
                    contents.now = bus.peek(event.cell);
                    contents.changes++;
                }
            }
        });
    }

    /** Follow these cells from now on, and forget any others. */
    watch(cells: readonly WatchedCell[]): void {
        this.#contents = new Map(cells.map(({ cell }) => [cell, { ...NOTHING }]));
    }

    look(cell: number): Readonly<Contents> {
        return this.#contents.get(cell) ?? NOTHING;
    }
}
