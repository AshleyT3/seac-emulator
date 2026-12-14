/**
 * The input-output section. During phase 4 it moves words between memory and the
 * unit that the selection circuits have connected.
 *
 * In SEAC, words stopped on the way in the shift register, because the units, the
 * wiring and the two memories all ran at different speeds. We leave that out.
 */

import { NotEmulated, type Bus, type Phase, type Unit } from "./bus.ts";
import { Operation } from "./instruction.ts";
import type { Device } from "./input-output-devices.ts";
import type { SelectionCircuits } from "./selection-circuits.ts";

export class InputOutput implements Unit {
    readonly name = "input-output";

    #bus: Bus;
    #selection: SelectionCircuits;
    #wordsMoved: number = 0;

    constructor(bus: Bus, selection: SelectionCircuits) {
        this.#bus = bus;
        this.#selection = selection;
    }

    /** While SEAC waits for input: which word it is waiting for, and out of how many. */
    get wordWanted(): { number: number; of: number } {
        return { number: this.#wordsMoved + 1, of: this.#wordCount };
    }

    onPhase(phase: Phase): void {
        if (phase === 1) {
            this.#wordsMoved = 0;
        }
        if (phase !== 4) {
            return;
        }

        switch (this.#bus.instruction.operation) {
            case Operation.Input:
                this.#input();
                break;

            case Operation.Output:
                this.#output();
                break;

            case Operation.Reverse:
                this.#selection.forInput?.reverse(this.#wordCount);
                break;
        }
    }

    /**
     * Read words into memory, starting at gamma. If the unit has no word to give,
     * SEAC waits here. Phase 4 is tried again later and carries on where it was.
     */
    #input(): void {
        const device = this.#selection.forInput;
        this.#requireStartOfTank();

        while (this.#wordsMoved < this.#wordCount) {
            const word = device?.read();
            if (word === undefined) {
                this.#wait(device, "input");
                return;
            }
            // While inserting, every word goes to cell 000, "one on top of another, so
            // only the last one would remain". (Technical Memorandum 1, section III D)
            const cellsPastGamma = this.#bus.inserting ? 0 : this.#wordsMoved;
            this.#bus.writeMemory(word, device!.name, cellsPastGamma);
            this.#wordsMoved++;
        }
    }

    /** Write words out from memory, starting at gamma. */
    #output(): void {
        const device = this.#selection.forOutput;
        this.#requireStartOfTank();

        if (device === undefined) {
            this.#wait(device, "output");
            return;
        }
        for (let i = 0; i < this.#wordCount; i++) {
            device.write(this.#bus.readMemory(device.name, i));
        }
    }

    #wait(device: Device | undefined, direction: "input" | "output"): void {
        this.#bus.waiting = true;
        this.#bus.announce({ kind: "waiting", unit: device?.name ?? "OFF", direction });
    }

    /**
     * One word if beta is odd. Otherwise eight, unless the operator has set WORD BLOCK
     * to SINGLE or is inserting a word.
     */
    get #wordCount(): 1 | 8 {
        if (this.#bus.instruction.wordCount === 1 || this.#bus.wordBlock === "SINGLE") {
            return 1;
        }
        return this.#bus.inserting && this.#bus.wordBlock !== "EIGHT" ? 1 : 8;
    }

    /**
     * Eight words must start at the beginning of a tank: a cell number that is a
     * multiple of 8. SEAC allowed other cells, with odd results, but we do not do
     * that yet. (1956 manual, section 4.8 f, page 64)
     */
    #requireStartOfTank(): void {
        const { gamma } = this.#bus.instruction;

        if (this.#wordCount === 8 && gamma % 8 !== 0) {
            throw new NotEmulated(
                `Eight words cannot start at cell ${gamma.toString(16)}: not a multiple of 8`,
            );
        }
    }
}
