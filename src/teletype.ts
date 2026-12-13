/**
 * The teletype: SEAC's keyboard, printer and paper tape reader.
 */

import { NotEmulated } from "./bus.ts";
import type { Device } from "./input-output-devices.ts";
import { Word } from "./word.ts";

export class Teletype implements Device {
    readonly name = "TEL";

    /** The COLUMNS switch: how many words to print on a line. */
    columns: number = 1;

    /**
     * SEAC printed the digit D as a period and F as a space. Set this to print the
     * letters instead, which are easier to read.
     */
    printLetters: boolean = true;

    /** Everything printed so far, one entry for each line. */
    readonly paper: string[] = [];

    #waiting: Word[] = [];
    #wordsOnLine: number = 0;

    /** The operator types a word, such as "1A-". A plus sign may be left out. */
    type(text: string): void {
        this.#waiting.push(Word.parse(text));

        // The typewriter shows what is typed, and ENTER returns the carriage.
        this.paper.push(text.trim().toUpperCase());
        this.reset();
    }

    /** Put a paper tape in the reader. SEAC reads it as if the words were typed. */
    load(words: readonly Word[]): void {
        this.#waiting = [...words];
    }

    /** How many words are typed or on tape, but not read yet. */
    get wordsWaiting(): number {
        return this.#waiting.length;
    }

    read(): Word | undefined {
        return this.#waiting.shift();
    }

    /** Minus is printed after the number. Plus is left blank. */
    write(word: Word): void {
        const digits = this.printLetters
            ? word.hex
            : word.hex.replaceAll("D", ".").replaceAll("F", " ");
        const text = digits + (word.negative ? "-" : " ");

        if (this.#wordsOnLine === 0) {
            this.paper.push(text);
        } else {
            this.paper[this.paper.length - 1] += " " + text;
        }
        this.#wordsOnLine = (this.#wordsOnLine + 1) % this.columns;
    }

    /** The PRINTER RESET button: the next word starts a new line. */
    reset(): void {
        this.#wordsOnLine = 0;
    }

    reverse(): void {
        throw new NotEmulated("The teletype cannot run backward");
    }
}
