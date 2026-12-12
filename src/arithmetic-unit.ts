/**
 * The arithmetic unit. Beta arrives in phase 2. Alpha arrives in phase 3 and the
 * unit computes. The result leaves in phase 4.
 *
 * Numbers have 2 digits before the binary point and 42 after it. Digits that
 * overflow are lost with no warning; programmers had to plan for that.
 *
 * Sources: "V. Instructions" (NBS Division 12), sections C and D; the
 * three-address manual (1956), sections 4.4 to 4.7.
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
        const { alpha, beta, gamma } = this.#bus.instruction;

        switch (phase) {
            case 1:
                this.#result = undefined;
                break;

            case 2:
                this.#beta = this.#bus.readMemory(beta, this.name);
                break;

            case 3:
                this.#alpha = this.#bus.readMemory(alpha, this.name);
                this.#compute();
                break;

            case 4:
                if (this.#result !== undefined) {
                    this.#bus.writeMemory(gamma, this.#result, this.name);
                }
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
                this.#result = divide(beta, alpha);
                break;

            case Operation.LogicalTransfer:
                this.#result = this.#logicalTransfer();
                break;

            case Operation.LogicalProduct:
                this.#result = Word.fromDigits(alpha.digits & beta.digits);
                break;

            case Operation.Clear:
                this.#result = Word.ZERO;
                break;

            // Comparisons have no result. They only choose the next instruction.

            case Operation.CompareAlgebraic:
                this.#bus.gammaNext = alpha.value < beta.value;
                break;

            case Operation.CompareAbsolute:
                this.#bus.gammaNext = alpha.magnitude < beta.magnitude;
                break;

            case Operation.CompareEqual:
                // Unlike the other two, this one sees -0 and +0 as different.
                this.#bus.gammaNext = alpha.digits !== beta.digits;
                break;
        }
    }

    /**
     * Where beta has a 1, copy that digit of alpha into gamma. Leave the rest of
     * gamma alone. The sign takes part too: minus is 1, plus is 0.
     */
    #logicalTransfer(): Word {
        const gamma = this.#bus.readMemory(this.#bus.instruction.gamma, this.name);
        const chosen = this.#beta.digits;

        return Word.fromDigits(
            (gamma.digits & ~chosen) | (this.#alpha.digits & chosen),
        );
    }
}

/**
 * A sum or difference. A true result of zero is always +0, but a result of
 * exactly -4 overflows and leaves -0.
 */
function fromValue(value: bigint): Word {
    return value < 0n ? new Word(-value, true) : new Word(value);
}

// In multiplying and dividing, the result is minus if the signs differ. That holds
// even when the result is zero, which makes -0.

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
