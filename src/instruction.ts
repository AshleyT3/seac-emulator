/**
 * A word read as an instruction, in the original four-address form:
 *
 *     alpha      beta       gamma      delta      operation  sign
 *     10 digits  10 digits  10 digits  10 digits  4 digits   1 digit
 *
 * Alpha and beta are normally the cells holding the two operands. Gamma is the
 * cell for the result. Delta is the cell holding the next instruction. A minus
 * sign marks an instruction the operator may want SEAC to halt after.
 */

import { Word } from "./word.ts";

export const Operation = {
    Input: 0x0,
    LogicalTransfer: 0x1,
    Clear: 0x2,
    LogicalProduct: 0x3,
    Subtract: 0x4,
    Add: 0x5,
    File: 0x6,
    Reverse: 0x7,
    MultiplyHigh: 0x8,
    MultiplyRounded: 0x9,
    MultiplyLow: 0xa,
    Divide: 0xb,
    CompareAlgebraic: 0xc,
    CompareAbsolute: 0xd,
    CompareEqual: 0xe,
    Output: 0xf,
} as const;

const ADDRESS_MASK = 0x3ffn;

export class Instruction {
    readonly word: Word;
    readonly alpha: number;
    readonly beta: number;
    readonly gamma: number;
    readonly delta: number;
    readonly operation: number;

    constructor(word: Word) {
        const digits = word.magnitude;

        this.word = word;
        this.alpha = Number((digits >> 34n) & ADDRESS_MASK);
        this.beta = Number((digits >> 24n) & ADDRESS_MASK);
        this.gamma = Number((digits >> 14n) & ADDRESS_MASK);
        this.delta = Number((digits >> 4n) & ADDRESS_MASK);
        this.operation = Number(digits & 0xfn);
    }

    /** Put the parts together into a word. The reverse of the constructor. */
    static encode(
        alpha: number,
        beta: number,
        gamma: number,
        delta: number,
        operation: number,
        negative: boolean = false,
    ): Word {
        const digits =
            (BigInt(alpha) << 34n) |
            (BigInt(beta) << 24n) |
            (BigInt(gamma) << 14n) |
            (BigInt(delta) << 4n) |
            BigInt(operation);

        return new Word(digits, negative);
    }

    get negative(): boolean {
        return this.word.negative;
    }

    /**
     * Input, output and reverse have no use for beta as an address, so SEAC used its last
     * digit for something else. They move one word if beta is odd, or eight if even.
     * (1956 manual, page 56)
     */
    get wordCount(): 1 | 8 {
        return this.beta % 2 === 1 ? 1 : 8;
    }

    /**
     * Input, output and reverse can name a unit with five digits: the last three
     * of alpha and the first two of beta. Zero leaves the choice to the operator.
     */
    get unitNumber(): number {
        return ((this.alpha & 0b111) << 2) | (this.beta >> 8);
    }
}
