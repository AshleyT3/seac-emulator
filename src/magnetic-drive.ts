/**
 * A magnetic wire or tape drive: a row of words that can be read, written and run
 * backward.
 */

import type { Device } from "./selection-circuits.ts";
import type { Word } from "./word.ts";

export class MagneticDrive implements Device {
    readonly name: string;

    #words: Word[] = [];
    #position: number = 0;

    constructor(name: string) {
        this.name = name;
    }

    /** Put in a wire cartridge or tape, ready to play from the beginning. */
    load(words: Word[]): void {
        this.#words = [...words];
        this.#position = 0;
    }

    /** Everything recorded so far. */
    get words(): readonly Word[] {
        return this.#words;
    }

    /** How many words from the beginning the wire is now. */
    get position(): number {
        return this.#position;
    }

    read(): Word | undefined {
        if (this.#position >= this.#words.length) {
            return undefined;
        }
        return this.#words[this.#position++];
    }

    write(word: Word): void {
        this.#words[this.#position++] = word;
    }

    reverse(count: number): void {
        this.#position = Math.max(0, this.#position - count);
    }
}
