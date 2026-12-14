/**
 * Runs SEAC at the speed the visitor chooses, a little each time the screen is drawn. Or
 * SEAC stands still, and the visitor moves it on one step at a time.
 */

import type { Seac } from "../seac.ts";
import { millisecondsFor } from "../timing.ts";

export type Speed = "step" | "slow" | "real" | "fast";

const SLOW_MILLISECONDS_PER_PHASE = 700;
const FAST_PHASES_PER_FRAME = 100_000;

/** After a pause, such as a hidden browser tab, do not try to catch up. */
const LONGEST_FRAME = 100;

export class Clock {
    speed: Speed = "real";

    #seac: Seac;
    #isPrinting: () => boolean;
    #lastTick: number = 0;

    /** How many milliseconds of SEAC's time are still to be run. */
    #owed: number = 0;

    /** SEAC stands still while `isPrinting` is true, as it did for the teletype. */
    constructor(seac: Seac, isPrinting: () => boolean) {
        this.#seac = seac;
        this.#isPrinting = isPrinting;
    }

    /** Run SEAC for the time since the last call. */
    tick(now: number): void {
        const { manual } = this.#seac;
        const elapsed = Math.min(now - this.#lastTick, LONGEST_FRAME);
        this.#lastTick = now;

        if (this.#isPrinting()) {
            return;
        }
        this.#owed += elapsed;

        if (!manual.running) {
            // So that the first phase comes right after START.
            this.#owed = SLOW_MILLISECONDS_PER_PHASE;
            return;
        }

        switch (this.speed) {
            case "step":
                // A word the visitor types finishes the phase that was waiting for it.
                if (this.#seac.bus.waiting) {
                    manual.run(1);
                }
                break;

            case "slow":
                if (this.#owed >= SLOW_MILLISECONDS_PER_PHASE) {
                    manual.run(1);
                    this.#owed = 0;
                }
                break;

            case "real":
                this.#owed = Math.min(this.#owed, LONGEST_FRAME);
                this.#runAtRealSpeed();
                break;

            case "fast":
                this.#runFast();
                this.#owed = 0;
                break;
        }
    }

    /** Run one phase. If SEAC is halted, this presses START first. */
    stepPhase(): void {
        const { manual } = this.#seac;

        this.speed = "step";
        if (!this.#isPrinting()) {
            manual.start();
            manual.run(1);
        }
    }

    /** Run until this instruction is done. If SEAC is between instructions, do the next. */
    stepInstruction(): void {
        const { bus, control, manual } = this.#seac;

        do {
            this.stepPhase();
        } while (
            manual.running &&
            !bus.waiting &&
            !this.#isPrinting() &&
            control.phase !== 1
        );
    }

    #runFast(): void {
        const { bus, manual } = this.#seac;

        for (let count = 0; count < FAST_PHASES_PER_FRAME && manual.running; count++) {
            manual.run(1);

            if (bus.waiting || this.#isPrinting()) {
                return;
            }
        }
    }

    #runAtRealSpeed(): void {
        const { bus, control, manual } = this.#seac;

        while (this.#owed > 0 && manual.running && !this.#isPrinting()) {
            manual.run(1);

            if (bus.waiting) {
                this.#owed = 0;
            } else if (control.phase === 1) {
                this.#owed -= millisecondsFor(bus.instruction.operation);
            }
        }
    }
}
