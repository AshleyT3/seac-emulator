/**
 * Manual control: the operator's switches and buttons for starting and halting.
 *
 * Source: NBS Technical Memorandum 1, "Operation of SEAC Control Panel as of
 * October, 1951", sections I, IV and VIII.
 */

import { NotEmulated, type Bus, type Phase } from "./bus.ts";
import type { ControlUnit } from "./control-unit.ts";
import { Operation } from "./instruction.ts";

export type HaltPhase = "NONE" | "NORMAL" | "BREAKPOINT" | "SINGLE";

export class ManualControl {
    /** RUN keeps going after START. HALT stops after each instruction. */
    runHalt: "RUN" | "HALT" = "HALT";

    /**
     * NONE        never halt because of the instruction
     * NORMAL      halt after a negative output instruction
     * BREAKPOINT  halt after any negative instruction
     * SINGLE      halt after every phase
     */
    haltPhase: HaltPhase = "BREAKPOINT";

    #bus: Bus;
    #control: ControlUnit;
    #running: boolean = false;

    constructor(bus: Bus, control: ControlUnit) {
        this.#bus = bus;
        this.#control = control;
    }

    get running(): boolean {
        return this.#running;
    }

    /** The START button. */
    start(): void {
        this.#running = true;
    }

    /** The CONTROL CLEAR button. */
    clearControl(): void {
        this.#control.clear();
    }

    /** The MEMORY CLEAR button. */
    clearMemory(): void {
        this.#bus.clearMemory();
    }

    /**
     * Run until SEAC halts, has to wait for input, or reaches the phase limit.
     * The limit lets a web page run a little at a time and stay responsive.
     */
    run(phaseLimit: number = Infinity): void {
        for (let count = 0; this.#running && count < phaseLimit; count++) {
            this.runPhase();

            if (this.#bus.waiting) {
                return;
            }
        }
    }

    /** Carry out one phase, then decide whether to halt. */
    runPhase(): void {
        const phase = this.#control.phase;

        try {
            this.#control.runPhase();
        } catch (error) {
            if (error instanceof NotEmulated) {
                this.#halt(error.message);
                return;
            }
            throw error;
        }

        if (!this.#bus.waiting) {
            const reason = this.#reasonToHalt(phase);
            if (reason !== undefined) {
                this.#halt(reason);
            }
        }
    }

    #reasonToHalt(finishedPhase: Phase): string | undefined {
        const { negative, operation } = this.#bus.instruction;

        if (this.haltPhase === "SINGLE") {
            return `HALT PHASE is on SINGLE: phase ${finishedPhase} is done`;
        }
        if (finishedPhase !== 4) {
            return undefined;
        }
        if (this.runHalt === "HALT") {
            return "RUN-HALT is on HALT";
        }
        if (this.haltPhase === "BREAKPOINT" && negative) {
            return "HALT PHASE is on BREAKPOINT and the instruction was negative";
        }
        if (this.haltPhase === "NORMAL" && negative && operation === Operation.Output) {
            return "HALT PHASE is on NORMAL and the output instruction was negative";
        }
        return undefined;
    }

    #halt(reason: string): void {
        this.#running = false;
        this.#bus.announce({ kind: "halt", reason });
    }
}
