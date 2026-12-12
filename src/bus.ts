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
 * Anything can watch the bus. That is how the page knows what to show.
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
    /** Where `chosen` has a 1, replace that digit of the cell. Keep the others. */
    replaceDigits(cell: number, word: Word, chosen: Word): void;
    clear(): void;
}

/** What someone watching the bus can see. */
export type BusEvent =
    | { kind: "phase"; phase: Phase }
    | { kind: "transfer"; from: string; to: string; cell: number; word: Word }
    | { kind: "waiting"; unit: string; direction: "input" | "output" }
    | { kind: "halt"; reason: string };

export type MemorySwitch = "NORMAL" | "ACOUSTIC" | "ELECTROSTATIC";
export type WordBlock = "NORMAL" | "SINGLE" | "EIGHT";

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

    /** Set by the control unit: the cell to use in this phase. */
    address: number = 0;

    /** Set by the arithmetic unit: a comparison says to go to gamma next. */
    gammaNext: boolean = false;

    /** Set by the input-output section: the phase cannot finish yet. */
    waiting: boolean = false;

    /** Set by the control unit: the INSTRUCTION switch is inserting one word. */
    inserting: boolean = false;

    // ---- Switches on the control panel that more than one part looks at. ----

    /**
     * Use only one memory. A cell that belongs to the other one is moved by 200 (512), so
     * cell 205 becomes 005, or 005 becomes 205. (Technical Memorandum 1, section IV A)
     */
    memorySwitch: MemorySwitch = "NORMAL";

    /** Move one word or eight, whatever the instruction says. */
    wordBlock: WordBlock = "NORMAL";

    #units: Unit[] = [];
    #memories: Memory[] = [];
    #watchers: BusWatcher[] = [];
    #printer: ((word: Word) => void) | undefined;

    connect(...units: Unit[]): void {
        this.#units.push(...units);
    }

    connectMemory(...memories: Memory[]): void {
        this.#memories.push(...memories);
    }

    /** Say where words printed by manual control and the automonitor go. */
    connectPrinter(printer: (word: Word) => void): void {
        this.#printer = printer;
    }

    /** Print a word that no instruction asked for. */
    print(word: Word): void {
        this.#printer?.(word);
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

    // The control unit chooses the cell. Input and output can move eight words in one
    // phase, so they also say how many cells past it to go.

    /** Carry a word from memory to one of the parts. */
    readMemory(to: string, cellsPast: number = 0): Word {
        const cell = this.address + cellsPast;
        const { memory, actualCell } = this.#locate(cell);
        const word = memory.read(actualCell);

        this.announce({ kind: "transfer", from: memory.name, to, cell, word });
        return word;
    }

    /** Carry a word from one of the parts to memory. */
    writeMemory(word: Word, from: string, cellsPast: number = 0): void {
        const cell = this.address + cellsPast;
        const { memory, actualCell } = this.#locate(cell);

        memory.write(actualCell, word);
        this.announce({ kind: "transfer", from, to: memory.name, cell, word });
    }

    /** Carry a word to memory, but replace only the digits where `chosen` has a 1. */
    replaceDigits(word: Word, chosen: Word, from: string): void {
        const cell = this.address;
        const { memory, actualCell } = this.#locate(cell);

        memory.replaceDigits(actualCell, word, chosen);
        this.announce({ kind: "transfer", from, to: memory.name, cell, word });
    }

    // ---- For displays and tests. SEAC takes no part in these. ----

    /** Look at a cell. */
    peek(cell: number): Word {
        const { memory, actualCell } = this.#locate(cell);
        return memory.read(actualCell);
    }

    /** Put a word in a cell. */
    poke(cell: number, word: Word): void {
        const { memory, actualCell } = this.#locate(cell);
        memory.write(actualCell, word);
    }

    /** Clear the memory chosen by the MEMORY switch, or both on NORMAL. */
    clearMemory(): void {
        for (const memory of this.#memories) {
            if (this.memorySwitch === "NORMAL" || memory.holds(this.#actualCell(0))) {
                memory.clear();
            }
        }
    }

    #actualCell(cell: number): number {
        switch (this.memorySwitch) {
            case "NORMAL":
                return cell;
            case "ACOUSTIC":
                return cell % 0x200;
            case "ELECTROSTATIC":
                return (cell % 0x200) + 0x200;
        }
    }

    #locate(cell: number): { memory: Memory; actualCell: number } {
        const actualCell = this.#actualCell(cell);
        const memory = this.#memories.find((candidate) => candidate.holds(actualCell));

        if (memory === undefined) {
            throw new NotEmulated(`There is no memory cell ${cell.toString(16)}`);
        }
        return { memory, actualCell };
    }
}
