/** Follows how far a visitor has gotten with the steps for running a program. */

import type { Seac } from "../seac.ts";
import type { Step } from "./programs.ts";

const CELLS = 0x400;

export class RunSteps {
    /** CONTROL CLEAR and MEMORY CLEAR were pressed before SEAC started. */
    isClear: boolean = false;

    /** The tapes were ready for SEAC to read. */
    isLoaded: boolean = false;

    /** How many of the program's own steps are done. */
    stepsDone: number = 0;

    #seac: Seac;
    #tapesReady: () => boolean;
    #steps: readonly Step[] = [];

    /** `tapesReady` says if all the program's tapes are loaded, with nothing read yet. */
    constructor(seac: Seac, tapesReady: () => boolean) {
        this.#seac = seac;
        this.#tapesReady = tapesReady;

        seac.bus.watch((event) => {
            if (event.kind !== "phase") {
                return;
            }
            const { source, cell, instructionSwitch } = seac.control;

            if (event.phase === 1 && source === "memory") {
                this.#onProgress(cell);
            }
            if (
                event.phase === 4 &&
                source === "switch" &&
                instructionSwitch === "CLEAR"
            ) {
                this.#onProgress("CLEAR");
            }
        });
    }

    /** Begin again, with the steps for another program. */
    follow(steps: readonly Step[]): void {
        this.#steps = steps;
        this.isClear = false;
        this.isLoaded = false;
        this.stepsDone = 0;
        this.refresh();
    }

    /** Look at SEAC again. */
    refresh(): void {
        if (this.#seac.control.source === "nothing") {
            this.stepsDone = 0;
            this.isClear = this.#memoryIsClear();
            this.isLoaded = this.#tapesReady();
        } else {
            // The words are being read by now. It is enough that they were ready once.
            this.isLoaded ||= this.#tapesReady();
        }
    }

    #onProgress(reached: Step["until"]): void {
        if (
            this.isClear &&
            this.isLoaded &&
            reached === this.#steps[this.stepsDone]?.until
        ) {
            this.stepsDone++;
        }
    }

    #memoryIsClear(): boolean {
        for (let cell = 0; cell < CELLS; cell++) {
            if (this.#seac.bus.peek(cell).digits !== 0n) {
                return false;
            }
        }
        return true;
    }
}
