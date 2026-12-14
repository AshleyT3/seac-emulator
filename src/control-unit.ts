/**
 * The control unit brings in each instruction, holds it while it is carried out,
 * and counts the four phases.
 */

import { AddressSelector } from "./address-selector.ts";
import type { Bus, Phase, Unit } from "./bus.ts";
import { Instruction, Operation } from "./instruction.ts";
import { Word } from "./word.ts";

/** The INSTRUCTION switch: what to do for an instruction in phase 1. */
export type InstructionSwitch = "NORMAL" | "INSERT" | "HOLD" | "CLEAR";

export class ControlUnit implements Unit {
    readonly name = "control unit";

    /** The phase that comes next. */
    phase: Phase = 1;

    /** The cell that the current instruction came from. */
    cell: number = 0;

    /** The cell that the instruction before it came from. */
    previousCell: number = 0;

    /**
     * Where the current instruction came from: a cell in memory, or the INSTRUCTION switch.
     * It is "nothing" after CONTROL CLEAR.
     */
    source: "nothing" | "memory" | "switch" = "nothing";

    /** Set by manual control. */
    instructionSwitch: InstructionSwitch = "NORMAL";

    readonly addressSelector: AddressSelector;

    #bus: Bus;

    constructor(bus: Bus) {
        this.#bus = bus;
        this.addressSelector = new AddressSelector(bus);
    }

    /** Choose the cell, carry out one phase, then move the phase counter on. */
    runPhase(): void {
        this.#bus.address = this.addressSelector.select(this.phase);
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
            this.#bus.writeMemory(this.addresses, this.name);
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
     * The CONTROL CLEAR button. An instruction of all zeros has delta 000, so the
     * next instruction will come from cell 000.
     */
    clear(): void {
        this.phase = 1;
        this.cell = 0;
        this.previousCell = 0;
        this.source = "nothing";
        this.#bus.instruction = new Instruction(Word.ZERO);
        this.#bus.gammaNext = false;
        this.#bus.waiting = false;
    }

    /**
     * Put the instruction 00000 00000 0- in the loop, in place of what is there.
     *
     * Operation 0 is input, and gamma is 000, so this instruction reads words into memory
     * starting at cell 000. That is how the first program got into an empty machine.
     */
    holdNothing(): void {
        this.source = "switch";
        this.#bus.instruction = new Instruction(new Word(0n, true));
        this.#bus.gammaNext = false;
    }

    #bringInInstruction(): void {
        this.#bus.inserting = this.instructionSwitch === "INSERT";

        switch (this.instructionSwitch) {
            case "NORMAL":
                this.previousCell = this.cell;
                this.cell = this.#bus.address;
                this.#bus.instruction = new Instruction(
                    this.#bus.readMemory(this.name),
                );
                this.source = "memory";
                break;

            // These two read in words from cell 000: one word for INSERT, eight for CLEAR.
            // (Technical Memorandum 1, section III)
            case "INSERT":
            case "CLEAR":
                this.holdNothing();
                break;

            case "HOLD":
                break;
        }
        this.#bus.gammaNext = false;
    }
}
