/**
 * The control unit brings in each instruction, holds it while it is carried out,
 * and counts the four phases.
 */

import type { Bus, Phase, Unit } from "./bus.ts";
import { Instruction, Operation } from "./instruction.ts";
import { Word } from "./word.ts";

export class ControlUnit implements Unit {
    readonly name = "control unit";

    /** The phase that comes next. */
    phase: Phase = 1;

    /** The cell that the current instruction came from. */
    cell: number = 0;

    /** The cell that the instruction before it came from. */
    previousCell: number = 0;

    #bus: Bus;

    constructor(bus: Bus) {
        this.#bus = bus;
    }

    /** Carry out one phase, then move the phase counter on. */
    runPhase(): void {
        this.#bus.signalPhase(this.phase);

        if (!this.#bus.waiting) {
            this.phase = this.phase === 4 ? 1 : ((this.phase + 1) as Phase);
        }
    }

    onPhase(phase: Phase): void {
        if (phase === 1) {
            this.#bringInNextInstruction();
        }
        if (phase === 4 && this.#bus.instruction.operation === Operation.File) {
            this.#bus.writeMemory(
                this.#bus.instruction.gamma,
                this.counters,
                this.name,
            );
        }
    }

    /**
     * Both address counters as one word: 0FFFF, the cell of this instruction, and the
     * cell of the one before it. Operation 6 (file) stores this word, and SEAC prints
     * it when asked to print its counters.
     *
     * This is what a printout from May 1956 shows SEAC doing in four-address mode.
     */
    get counters(): Word {
        return new Word(
            (0x0ffffn << 24n) | (BigInt(this.cell) << 12n) | BigInt(this.previousCell),
        );
    }

    /**
     * The CONTROL CLEAR button. An instruction of all zeros has delta 000, so the
     * next instruction will come from cell 000.
     */
    clear(): void {
        this.phase = 1;
        this.cell = 0;
        this.previousCell = 0;
        this.#bus.instruction = new Instruction(Word.ZERO);
        this.#bus.gammaNext = false;
        this.#bus.waiting = false;
    }

    /**
     * The instruction just finished says where to go: to delta, or to gamma if it
     * was a comparison that came out true.
     */
    #bringInNextInstruction(): void {
        const finished = this.#bus.instruction;

        this.previousCell = this.cell;
        this.cell = this.#bus.gammaNext ? finished.gamma : finished.delta;
        this.#bus.gammaNext = false;
        this.#bus.instruction = new Instruction(
            this.#bus.readMemory(this.cell, this.name),
        );
    }
}
