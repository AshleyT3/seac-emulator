/**
 * A SEAC word: 44 binary digits and a sign.
 *
 * The same word can be a number or an instruction. As a number, its binary
 * point sits after the second digit, so sizes run from 0 to just under 4.
 *
 * The sign is a separate digit, so "minus zero" is a real value that a program
 * can make, store and test for.
 */

const MAGNITUDE_DIGITS = 44n;
const MAGNITUDE_MASK = (1n << MAGNITUDE_DIGITS) - 1n;

export class Word {
    static readonly ZERO = new Word(0n);

    /** The 44 digits, without the sign. */
    readonly magnitude: bigint;
    readonly negative: boolean;

    /** Digits that do not fit in 44 places are lost, as they were in SEAC. */
    constructor(magnitude: bigint, negative: boolean = false) {
        this.magnitude = magnitude & MAGNITUDE_MASK;
        this.negative = negative;
    }

    /**
     * Build a word from all 45 digits. The sign is the last: 0 plus, 1 minus.
     * (1956 manual, page 56)
     */
    static fromDigits(digits: bigint): Word {
        return new Word(digits >> 1n, (digits & 1n) === 1n);
    }

    /** Read a word as typed: up to 11 hexadecimal digits, then an optional sign. */
    static parse(text: string): Word {
        const match = /^([0-9A-F]{1,11})\s*([+-]?)$/i.exec(text.trim());
        if (match === null) {
            throw new Error(`"${text}" is not a SEAC word`);
        }
        return new Word(BigInt(`0x${match[1]}`), match[2] === "-");
    }

    /** All 45 digits, with the sign last. */
    get digits(): bigint {
        return (this.magnitude << 1n) | (this.negative ? 1n : 0n);
    }

    // ---- Combining two words, digit by digit. The signs take part: minus is 1. ----

    /** The digits that are 1 in both words. */
    and(other: Word): Word {
        return Word.fromDigits(this.digits & other.digits);
    }

    /** The digits that are 1 in either word. */
    or(other: Word): Word {
        return Word.fromDigits(this.digits | other.digits);
    }

    /** This word, with a 0 in every place where the other word has a 1. */
    erase(other: Word): Word {
        return Word.fromDigits(this.digits & ~other.digits);
    }

    /** The word as a signed whole number. Minus zero becomes plain zero. */
    get value(): bigint {
        return this.negative ? -this.magnitude : this.magnitude;
    }

    /** The 11 hexadecimal digits, without the sign. */
    get hex(): string {
        return this.magnitude.toString(16).toUpperCase().padStart(11, "0");
    }

    toString(): string {
        return this.hex + (this.negative ? "-" : "+");
    }
}
