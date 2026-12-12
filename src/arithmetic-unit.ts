/**
 * The arithmetic unit. Beta arrives in phase 2. Alpha arrives in phase 3 and the
 * unit computes. The result leaves in phase 4.
 *
 * Numbers have 2 digits before the binary point and 42 after it. Digits that
 * overflow are lost with no warning; programmers had to plan for that.
 *
 * SEAC did all of this with one adder and a few registers, which each held one word.
 * It multiplied by adding over and over, once for each digit of beta. We let the
 * computer you are using multiply, so you will not see that here.
 *
 * Sources: "V. Instructions" (NBS Division 12), sections C and D; the
 * three-address manual (1956), sections 4.4 to 4.7; NBS Circular 551, page 9.
 */

import type { Bus, Phase, Unit } from "./bus.ts";
import { Operation } from "./instruction.ts";
import { Word } from "./word.ts";

const FRACTION_DIGITS = 42n;
const FRACTION_MASK = (1n << FRACTION_DIGITS) - 1n;
const ALL_ONES = (1n << 44n) - 1n;

export class ArithmeticUnit implements Unit {
    readonly name = "arithmetic unit";

    #bus: Bus;
    #alpha: Word = Word.ZERO;
    #beta: Word = Word.ZERO;
    #result: Word | undefined;

    constructor(bus: Bus) {
        this.#bus = bus;
    }

    onPhase(phase: Phase): void {
        switch (phase) {
            case 1:
                this.#result = undefined;
                break;

            // Beta comes before alpha. To multiply, SEAC put beta in its multiplier
            // register, then alpha in its multiplicand register. (Circular 551, page 9)

            case 2:
                this.#beta = this.#bus.readMemory(this.name);
                break;

            case 3:
                this.#alpha = this.#bus.readMemory(this.name);
                this.#compute();
                break;

            case 4:
                this.#sendResult();
                break;
        }
    }

    #compute(): void {
        const alpha = this.#alpha;
        const beta = this.#beta;

        switch (this.#bus.instruction.operation) {
            case Operation.Add:
                this.#result = fromValue(alpha.value + beta.value);
                break;

            case Operation.Subtract:
                this.#result = fromValue(alpha.value - beta.value);
                break;

            case Operation.MultiplyHigh:
                this.#result = multiplyHigh(alpha, beta);
                break;

            case Operation.MultiplyRounded:
                this.#result = multiplyRounded(alpha, beta);
                break;

            case Operation.MultiplyLow:
                this.#result = multiplyLow(alpha, beta);
                break;

            case Operation.Divide:
                // SEAC divides beta by alpha. (1956 manual, page 57)
                this.#result = divide(beta, alpha);
                break;

            case Operation.LogicalTransfer:
                // This is only the first half of the operation, so gamma is not here. SEAC
                // finished it in phase 4, inside the memory. See #sendResult, below.
                this.#result = alpha.and(beta);
                break;

            case Operation.LogicalProduct:
                this.#result = alpha.and(beta);
                break;

            case Operation.Clear:
                this.#result = Word.ZERO;
                break;

            // Comparisons have no result. They only choose the next instruction: the one
            // in gamma if gammaNext is true, or else the one in delta, as usual.

            case Operation.CompareAlgebraic:
                this.#bus.gammaNext = alpha.value < beta.value;
                break;

            case Operation.CompareAbsolute:
                this.#bus.gammaNext = alpha.magnitude < beta.magnitude;
                break;

            case Operation.CompareEqual:
                // SEAC goes to gamma if the words are not equal. Unlike the other two, this
                // one sees -0 and +0 as different. (Handwritten in the 1956 manual, page 57)
                this.#bus.gammaNext = alpha.digits !== beta.digits;
                break;
        }
    }

    /**
     * Send the result to memory. Comparisons have none to send.
     *
     * Logical transfer replaces only some of the digits in gamma: the ones where beta has
     * a 1. For example, with words of four digits:
     *
     *     alpha          1234
     *     beta           00FF    F is all 1s, so this chooses the last two digits
     *     gamma before   9999
     *     gamma after    9934
     *
     * This unit never fetches gamma. It sends the new digits, and beta goes to the memory
     * to say which of the old ones to keep. From the SEAC Maintenance Manual (lead Lp,
     * page 43):
     *
     *     "During the 1st minor cycle of phase 4 of a Logical transfer operation every 1
     *     digit in beta will prevent recirculation of the corresponding digit in the
     *     gamma address in the mercury memory. But 0 digits of beta will allow
     *     recirculation of the corresponding gamma digit."
     *
     * Recirculation is going around again: digits in the mercury memory were always
     * moving. A minor cycle is the time one word takes to go by.
     *
     * That page does not say how the new digits were made. We think it was alpha AND
     * beta, because one signal (lead XL, page 110) worked the adder both for this and for
     * logical multiplication, which is alpha AND beta.
     */
    #sendResult(): void {
        if (this.#result === undefined) {
            return;
        }
        if (this.#bus.instruction.operation === Operation.LogicalTransfer) {
            this.#bus.replaceDigits(this.#result, this.#beta, this.name);
        } else {
            this.#bus.writeMemory(this.#result, this.name);
        }
    }
}

/**
 * A sum or difference. A true result of zero is always +0, but a result of
 * exactly -4 overflows and leaves -0. (1956 manual, page 59)
 */
function fromValue(value: bigint): Word {
    return value < 0n ? new Word(-value, true) : new Word(value);
}

// In multiplying and dividing, the result is minus if the signs differ. That holds
// even when the result is zero: "if a minus number is multiplied by +0, the product
// will be -0." (1956 manual, page 60)

/** The first 44 digits of the product, after the two that overflow. */
function multiplyHigh(alpha: Word, beta: Word): Word {
    const product = alpha.magnitude * beta.magnitude;

    return new Word(product >> FRACTION_DIGITS, alpha.negative !== beta.negative);
}

/** The same, rounded by adding the first digit that would have been dropped. */
function multiplyRounded(alpha: Word, beta: Word): Word {
    const product = alpha.magnitude * beta.magnitude;
    const firstDropped = (product >> (FRACTION_DIGITS - 1n)) & 1n;

    return new Word(
        (product >> FRACTION_DIGITS) + firstDropped,
        alpha.negative !== beta.negative,
    );
}

/** The last 42 digits of the product. */
function multiplyLow(alpha: Word, beta: Word): Word {
    const product = alpha.magnitude * beta.magnitude;

    return new Word(product & FRACTION_MASK, alpha.negative !== beta.negative);
}

/**
 * The quotient, not rounded. The manual calls a quotient of 4 or more meaningless
 * and does not say what it was. It does say that 0 divided by 0 gives all ones, so
 * we do the same when anything is divided by 0.
 */
function divide(dividend: Word, divisor: Word): Word {
    const negative = dividend.negative !== divisor.negative;

    if (divisor.magnitude === 0n) {
        return new Word(ALL_ONES, negative);
    }
    return new Word(
        (dividend.magnitude << FRACTION_DIGITS) / divisor.magnitude,
        negative,
    );
}
