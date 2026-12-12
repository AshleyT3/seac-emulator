/**
 * The electrostatic memory, also called the Williams memory: cells 200 to 3FF.
 *
 * Words are stored as spots of charge on the faces of cathode-ray tubes, the kind of
 * tube in an old television. A dot was a 0 and a dash was a 1. SEAC used 45 tubes at
 * once, one for each digit of a word, so it could read all the digits together. In the
 * acoustic memory they came out one after another.
 *
 * The charge leaks away, so SEAC kept scanning the tubes and writing every spot again. We
 * leave that out.
 *
 * This memory was added after the acoustic memory, and doubled SEAC's storage to 1,024
 * words. Programs used both the same way. Only the cell number was different.
 *
 * Source: NBS Circular 551, chapter 1, page 14.
 */

import type { Memory } from "./bus.ts";
import { Word } from "./word.ts";

const FIRST_CELL = 0x200;
const CELLS = 512;

export class ElectrostaticMemory implements Memory {
    readonly name = "electrostatic memory";

    #cells: Word[] = [];

    constructor() {
        this.clear();
    }

    holds(cell: number): boolean {
        return cell >= FIRST_CELL && cell < FIRST_CELL + CELLS;
    }

    read(cell: number): Word {
        return this.#cells[cell - FIRST_CELL];
    }

    write(cell: number, word: Word): void {
        this.#cells[cell - FIRST_CELL] = word;
    }

    /**
     * The second half of logical transfer. (The arithmetic unit does the first.)
     *
     * Where `chosen` has a 1, the new digit replaces the old one. Nothing goes around in
     * these tubes, so SEAC did this in the shift register, which every word passed through
     * on its way in or out. (SEAC Maintenance Manual, lead Lp, page 43)
     */
    replaceDigits(cell: number, word: Word, chosen: Word): void {
        const kept = this.read(cell).erase(chosen);
        this.write(cell, kept.or(word));
    }

    clear(): void {
        this.#cells = new Array<Word>(CELLS).fill(Word.ZERO);
    }
}
