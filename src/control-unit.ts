/**
 * The control unit brings in each instruction, holds it while it is carried out,
 * and counts the four phases.
 */

import type { Bus, Phase, Unit } from "./bus.ts";
import { Instruction, Operation } from "./instruction.ts";
import { Word } from "./word.ts";

/** Where phase 1 gets an instruction from. The operator can change this. */
export type InstructionSource = "NEXT" | "CELL ZERO" | "HOLD" | "INSERT" | "CLEAR";

export class ControlUnit implements Unit {
    readonly name = "control unit";

    /** The phase that comes next. */
    phase: Phase = 1;

    /** The cell that the current instruction came from. */
    cell: number = 0;

    /** The cell that the instruction before it came from. */
    previousCell: number = 0;

    /** Set by manual control. */
    source: InstructionSource = "NEXT";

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

    /** Stop waiting for a phase that cannot finish, and get ready for phase 1. */
    abandonPhase(): void {
        this.#bus.waiting = false;
        this.phase = 1;
    }

    onPhase(phase: Phase): void {
        if (phase === 1) {
            this.#bringInInstruction();
        }
        if (phase === 4 && this.#bus.instruction.operation === Operation.File) {
            this.#bus.writeMemory(
                this.#bus.instruction.gamma,
                this.addresses,
                this.name,
            );
        }
    }

    /**
     * Two addresses in one word: 0FFFF, the cell of this instruction, and the cell of
     * the one before it. Operation 6 (file) stores this word, and SEAC prints it when
     * PRINT OUT is on COUNTERS.
     *
     * Four-address mode has only one program counter. In three-address mode, which has
     * two, these are the places for counter 0 and counter 1. A printout from May 1956
     * shows what SEAC put there in four-address mode.
     */
    get addresses(): Word {
        return new Word(
            (0x0ffffn << 24n) | (BigInt(this.cell) << 12n) | BigInt(this.previousCell),
        );
    }

    /**
     * The cell of the next instruction. The one just finished says where to go: to
     * delta, or to gamma if it was a comparison that came out true.
     */
    get nextCell(): number {
        const { gamma, delta } = this.#bus.instruction;
        return this.#bus.gammaNext ? gamma : delta;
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

    /** Put the instruction 00000 00000 0- in the loop, in place of what is there. */
    holdNothing(): void {
        this.#bus.instruction = new Instruction(new Word(0n, true));
        this.#bus.gammaNext = false;
    }

    #bringInInstruction(): void {
        this.#bus.inserting = this.source === "INSERT";

        switch (this.source) {
            case "NEXT":
                this.#bringInFrom(this.nextCell);
                break;

            case "CELL ZERO":
                this.#bringInFrom(0);
                break;

            case "INSERT":
            case "CLEAR":
                this.holdNothing();
                break;

            case "HOLD":
                break;
        }
        this.#bus.gammaNext = false;
    }

    #bringInFrom(cell: number): void {
        this.previousCell = this.cell;
        this.cell = cell;
        this.#bus.instruction = new Instruction(this.#bus.readMemory(cell, this.name));
    }
}
