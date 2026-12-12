/**
 * The bus joins the parts of SEAC. The parts never call each other: every word
 * that moves between them, and every signal, goes through here.
 *
 * SEAC carries out each instruction in four phases, one for each time it uses
 * the memory:
 *
 *     Phase 1   the next instruction goes to the control unit
 *     Phase 2   the number in beta goes to the arithmetic unit
 *     Phase 3   the number in alpha goes to the arithmetic unit, which computes
 *     Phase 4   the result goes to gamma, or words are read in or printed out
 *
 * Anything can watch the bus. That is how the control panel will know what to show.
 *
 * Sources: NBS Circular 551, chapter 1, sections 2 and 3; NBS Technical
 * Memorandum 1 (1951), section VIII D.
 */

import { Instruction } from "./instruction.ts";
import { Word } from "./word.ts";

export type Phase = 1 | 2 | 3 | 4;

/** A part of SEAC that takes its turn in each phase. */
export interface Unit {
    readonly name: string;
    onPhase(phase: Phase): void;
}

/** A part of SEAC that stores words in numbered cells. */
export interface Memory {
    readonly name: string;
    holds(cell: number): boolean;
    read(cell: number): Word;
    write(cell: number, word: Word): void;
    clear(): void;
}

/** What someone watching the bus can see. */
export type BusEvent =
    | { kind: "phase"; phase: Phase }
    | { kind: "transfer"; from: string; to: string; cell: number; word: Word }
    | { kind: "waiting"; unit: string; direction: "input" }
    | { kind: "halt"; reason: string };

export type BusWatcher = (event: BusEvent) => void;

/**
 * Thrown when a program asks for something this emulator does not do. The
 * machine halts and shows the message.
 */
export class NotEmulated extends Error {}

export class Bus {
    // ---- Signal lines: one part sets them, the others look at them. ----

    /** Set by the control unit: the instruction being carried out. */
    instruction: Instruction = new Instruction(Word.ZERO);

    /** Set by the arithmetic unit: a comparison says to go to gamma next. */
    gammaNext: boolean = false;

    /** Set by the input-output section: the phase cannot finish yet. */
    waiting: boolean = false;

    #units: Unit[] = [];
    #memories: Memory[] = [];
    #watchers: BusWatcher[] = [];

    connect(...units: Unit[]): void {
        this.#units.push(...units);
    }

    connectMemory(...memories: Memory[]): void {
        this.#memories.push(...memories);
    }

    watch(watcher: BusWatcher): void {
        this.#watchers.push(watcher);
    }

    announce(event: BusEvent): void {
        for (const watcher of this.#watchers) {
            watcher(event);
        }
    }

    /** Give every part its turn in this phase. */
    signalPhase(phase: Phase): void {
        this.waiting = false;

        for (const unit of this.#units) {
            unit.onPhase(phase);
        }

        if (!this.waiting) {
            this.announce({ kind: "phase", phase });
        }
    }

    /** Carry a word from memory to one of the parts. */
    readMemory(cell: number, to: string): Word {
        const memory = this.#memoryFor(cell);
        const word = memory.read(cell);

        this.announce({ kind: "transfer", from: memory.name, to, cell, word });
        return word;
    }

    /** Carry a word from one of the parts to memory. */
    writeMemory(cell: number, word: Word, from: string): void {
        const memory = this.#memoryFor(cell);

        memory.write(cell, word);
        this.announce({ kind: "transfer", from, to: memory.name, cell, word });
    }

    /** Look at a cell without SEAC taking part. For displays and tests. */
    peek(cell: number): Word {
        return this.#memoryFor(cell).read(cell);
    }

    clearMemory(): void {
        for (const memory of this.#memories) {
            memory.clear();
        }
    }

    #memoryFor(cell: number): Memory {
        const memory = this.#memories.find((candidate) => candidate.holds(cell));
        if (memory === undefined) {
            throw new NotEmulated(`There is no memory cell ${cell.toString(16)}`);
        }
        return memory;
    }
}
