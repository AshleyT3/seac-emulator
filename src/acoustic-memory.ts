/**
 * The acoustic memory: cells 000 to 1FF.
 *
 * Words travel as sound pulses through 64 glass tubes of mercury, called tanks.
 * Each tank holds eight words. A pulse reaching the far end is sent back to the
 * start, so the words go around for as long as the power is on.
 *
 * One trip took 384 millionths of a second. The speed of sound in mercury changes with
 * temperature, so the tanks were kept at 50 degrees C, give or take a quarter of a
 * degree. We store the words and leave out the sound.
 *
 * Source: NBS Circular 551, chapter 1, page 11.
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

    /**
     * The second half of logical transfer. (The arithmetic unit does the first.)
     *
     * Digits come out of a tank one at a time and normally go straight back in. Where
     * `chosen` has a 1, SEAC stops the old digit and the new one goes in. Where it has a
     * 0, the old digit goes around again. (SEAC Maintenance Manual, lead Lp, page 43)
     */
    replaceDigits(cell: number, word: Word, chosen: Word): void {
        const kept = this.read(cell).erase(chosen);
        this.write(cell, kept.or(word));
    }

    clear(): void {
        this.#tanks = Array.from({ length: TANKS }, () =>
            new Array<Word>(WORDS_PER_TANK).fill(Word.ZERO),
        );
    }
}
