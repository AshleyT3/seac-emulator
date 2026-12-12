/**
 * The automonitor. When it is on, SEAC prints what it is doing, one line for each
 * instruction. Programmers used it to find mistakes.
 *
 * Source: NBS Technical Memorandum 1 (1951), sections IX and X.
 */

import type { Bus, Phase } from "./bus.ts";
import type { ControlUnit } from "./control-unit.ts";

export type AutomonitorSwitch = "NORMAL" | "BREAKPOINT" | "ALL";

export class Automonitor {
    /**
     * NORMAL      print nothing
     * BREAKPOINT  for each instruction, print its address, the instruction, and
     *             what is in gamma afterward
     * ALL         the same, but START first prints what is already in gamma
     */
    switch: AutomonitorSwitch = "NORMAL";

    /** The last thing it did. Two lamps on the control panel show this. */
    lastStep: "NONE" | "COUNTERS" | "INSTRUCTION" | "PERFORMED" | "GAMMA" = "NONE";

    #bus: Bus;
    #control: ControlUnit;

    constructor(bus: Bus, control: ControlUnit) {
        this.#bus = bus;
        this.#control = control;
    }

    /** Manual control calls this when the operator presses START. */
    onStart(): void {
        if (this.switch === "ALL" && this.#control.phase === 1) {
            this.#printGamma();
        }
    }

    /** Manual control calls this after each phase. */
    afterPhase(phase: Phase): void {
        if (this.switch === "NORMAL") {
            return;
        }

        // The instruction is printed before SEAC performs it.
        if (phase === 1) {
            this.#bus.print(this.#control.addresses);
            this.lastStep = "COUNTERS";
            this.#bus.print(this.#bus.instruction.word);
            this.lastStep = "INSTRUCTION";
        }

        // Gamma is printed after.
        if (phase === 4) {
            this.lastStep = "PERFORMED";
            this.#printGamma();
            this.lastStep = "GAMMA";
        }
    }

    reset(): void {
        this.lastStep = "NONE";
    }

    #printGamma(): void {
        this.#bus.print(this.#bus.peek(this.#bus.instruction.gamma));
    }
}
