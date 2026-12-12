/**
 * The acoustic memory: cells 000 to 1FF.
 *
 * Words travel as sound pulses through 64 glass tubes of mercury, called tanks.
 * Each tank holds eight words. A pulse reaching the far end is sent back to the
 * start, so the words go around for as long as the power is on.
 */

import type { Memory } from "./bus.ts";
import { Word } from "./word.ts";

const TANKS = 64;
const WORDS_PER_TANK = 8;

export class AcousticMemory implements Memory {
    readonly name = "acoustic memory";

    #tanks: Word[][] = [];

    constructor() {
        this.clear();
    }

    holds(cell: number): boolean {
        return cell >= 0 && cell < TANKS * WORDS_PER_TANK;
    }

    read(cell: number): Word {
        return this.#tanks[Math.floor(cell / WORDS_PER_TANK)][cell % WORDS_PER_TANK];
    }

    write(cell: number, word: Word): void {
        this.#tanks[Math.floor(cell / WORDS_PER_TANK)][cell % WORDS_PER_TANK] = word;
    }

    clear(): void {
        this.#tanks = Array.from({ length: TANKS }, () =>
            new Array<Word>(WORDS_PER_TANK).fill(Word.ZERO),
        );
    }
}
