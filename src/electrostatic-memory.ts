/**
 * The electrostatic memory, also called the Williams memory: cells 200 to 3FF.
 *
 * Words are stored as spots of charge on the faces of cathode-ray tubes. It was
 * added after the acoustic memory, and doubled SEAC's storage to 1,024 words.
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

    clear(): void {
        this.#cells = new Array<Word>(CELLS).fill(Word.ZERO);
    }
}
