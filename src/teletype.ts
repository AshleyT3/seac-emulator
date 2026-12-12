/**
 * The teletype: SEAC's keyboard and printer.
 */

import { NotEmulated } from "./bus.ts";
import type { Device } from "./input-output.ts";
import { Word } from "./word.ts";

export class Teletype implements Device {
    readonly name = "TEL";

    /** Everything printed so far, one line for each word. */
    readonly paper: string[] = [];

    #typed: Word[] = [];

    /** The operator types a word, such as "1A-". A plus sign may be left out. */
    type(text: string): void {
        this.#typed.push(Word.parse(text));
    }

    read(): Word | undefined {
        return this.#typed.shift();
    }

    /** Minus is printed after the number. Plus is left blank. */
    write(word: Word): void {
        this.paper.push(word.hex + (word.negative ? "-" : " "));
    }

    reverse(): void {
        throw new NotEmulated("The teletype cannot run backward");
    }
}
