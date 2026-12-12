/**
 * The address selector. It is part of the control unit.
 *
 * SEAC uses the memory once in each phase. The address selector says which cell.
 * An instruction has four addresses, one for each phase:
 *
 *     Phase 2   beta
 *     Phase 3   alpha
 *     Phase 4   gamma
 *     Phase 1   delta, which is where to find the next instruction
 *
 * Source: NBS Circular 551, chapter 1, page 7 (the order) and page 11 (this part).
 */

import type { Bus, Phase } from "./bus.ts";

export class AddressSelector {
    /** The ADDRESS switch is on ZERO: take the next instruction from cell 000. */
    startAtZero: boolean = false;

    #bus: Bus;

    constructor(bus: Bus) {
        this.#bus = bus;
    }

    /** The cell to use in this phase. */
    select(phase: Phase): number {
        const { alpha, beta, gamma } = this.#bus.instruction;

        switch (phase) {
            case 1:
                return this.startAtZero ? 0 : this.nextCell;
            case 2:
                return beta;
            case 3:
                return alpha;
            case 4:
                return gamma;
        }
    }

    /**
     * The cell of the next instruction. In four-address mode, each instruction says where
     * to go next: to delta, or to gamma if it was a comparison that came out true.
     */
    get nextCell(): number {
        const { gamma, delta } = this.#bus.instruction;
        return this.#bus.gammaNext ? gamma : delta;
    }
}
