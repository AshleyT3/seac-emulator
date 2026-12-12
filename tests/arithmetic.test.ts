/** Each operation, checked against the rules in the SEAC manuals. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { Operation } from "../src/instruction.ts";
import { calculate } from "./helpers.ts";

// The binary point is after the second digit, so 40000000000 is 1.
const ONE = "40000000000";
const TWO = "80000000000";
const HALF = "20000000000";
const LARGEST = "FFFFFFFFFFF";

/** Each row: alpha, beta, expected gamma. */
function check(operation: number, rows: [string, string, string][]): void {
    for (const [alpha, beta, expected] of rows) {
        assert.equal(
            calculate(operation, alpha, beta).result,
            expected,
            `alpha ${alpha}, beta ${beta}`,
        );
    }
}

test("add", () => {
    check(Operation.Add, [
        ["5", "3", "00000000008+"],
        ["5", "3-", "00000000002+"],
        ["3", "5-", "00000000002-"],
        ["5", "5-", "00000000000+"],
        ["0-", "0-", "00000000000+"],
        [LARGEST, "2", "00000000001+"],
        [TWO + "-", TWO + "-", "00000000000-"], // exactly -4 leaves minus zero
    ]);
});

test("subtract beta from alpha", () => {
    check(Operation.Subtract, [
        ["5", "3", "00000000002+"],
        ["3", "5", "00000000002-"],
        ["5", "5", "00000000000+"],
        ["5", "3-", "00000000008+"],
    ]);
});

test("multiply, keeping the high-order digits", () => {
    check(Operation.MultiplyHigh, [
        [ONE, ONE, ONE + "+"],
        [HALF, HALF, "10000000000+"],
        [HALF, HALF + "-", "10000000000-"],
        [HALF + "-", HALF + "-", "10000000000+"],
        [TWO, TWO, "00000000000+"], // 4 overflows
        ["5-", "0", "00000000000-"], // minus times zero is minus zero
        ["3", HALF, "00000000001+"], // 1.5 units, not rounded
    ]);
});

test("multiply, rounded", () => {
    check(Operation.MultiplyRounded, [
        ["3", HALF, "00000000002+"],
        ["5", "10000000000", "00000000001+"], // 1.25 units
    ]);
});

test("multiply, keeping the low-order digits", () => {
    check(Operation.MultiplyLow, [
        ["A", "A", "00000000064+"],
        ["A", "A-", "00000000064-"],
        [ONE, ONE, "00000000000+"], // only the last 42 digits are kept
        ["3", HALF, "20000000000+"],
    ]);
});

test("divide beta by alpha", () => {
    check(Operation.Divide, [
        [TWO, ONE, HALF + "+"],
        [TWO, ONE + "-", HALF + "-"],
        [TWO + "-", ONE + "-", HALF + "+"],
        ["3", "1", "15555555555+"], // one third, not rounded
        [ONE, "0-", "00000000000-"],
        ["0", "0", LARGEST + "+"],
    ]);
});

test("logical transfer changes only the digits chosen by beta", () => {
    const transfer = (alpha: string, beta: string, gamma: string) =>
        calculate(Operation.LogicalTransfer, alpha, beta, gamma).result;

    assert.equal(transfer("ABCDEF01234", "00FFF000000", "11111111111"), "11CDE111111+");
    assert.equal(transfer("0-", "0-", "5"), "00000000005-");
    assert.equal(transfer("0+", "0-", "5-"), "00000000005+");
    assert.equal(transfer(LARGEST + "-", "0", "5"), "00000000005+");
});

test("logical product", () => {
    check(Operation.LogicalProduct, [
        ["FF00FF00FF0", "0FF00FF00FF", "0F000F000F0+"],
        ["5-", "5-", "00000000005-"],
        ["5-", "5", "00000000005+"],
    ]);
});

test("clear", () => {
    assert.equal(calculate(Operation.Clear, "5", "5", "7-").result, "00000000000+");
});

test("comparisons choose the next instruction and leave gamma alone", () => {
    const rows: [number, string, string, "gamma" | "delta"][] = [
        [Operation.CompareAlgebraic, "1", "2", "gamma"],
        [Operation.CompareAlgebraic, "2", "2", "delta"],
        [Operation.CompareAlgebraic, "3-", "2", "gamma"],
        [Operation.CompareAlgebraic, "0-", "0", "delta"],
        [Operation.CompareAbsolute, "3-", "2", "delta"],
        [Operation.CompareAbsolute, "2", "3-", "gamma"],
        [Operation.CompareAbsolute, "0-", "0", "delta"],
        [Operation.CompareEqual, "5", "5", "delta"],
        [Operation.CompareEqual, "5", "6", "gamma"],
        [Operation.CompareEqual, "0-", "0", "gamma"],
    ];
    for (const [operation, alpha, beta, next] of rows) {
        const outcome = calculate(operation, alpha, beta, "7-");
        assert.deepEqual(
            outcome,
            { result: "00000000007-", next },
            `operation ${operation.toString(16)}: ${alpha}, ${beta}`,
        );
    }
});
