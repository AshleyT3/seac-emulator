import assert from "node:assert/strict";
import { test } from "node:test";
import { assemble } from "../src/assembler.ts";

const words = (source: string) => assemble(source).map(({ word }) => word.toString());

test("each way of writing a word", () => {
    assert.deepEqual(words("00A: 00F 00E 00F 00B ADD"), ["03C0E03C0B5+"]);
    assert.deepEqual(words("00A: 00F 00E 00F 00B add halt"), ["03C0E03C0B5-"]);
    assert.deepEqual(words("00B: 0400F 04008 5"), ["0400F040085+"]);
    assert.deepEqual(words("00D: 00000 000064 +"), ["00000000064+"]);
    assert.deepEqual(words("00E: 1-"), ["00000000001-"]);
    assert.deepEqual(words("00F: 0n100"), ["00000000064+"]);
});

test("labels, with the first address taking part of the second's digits", () => {
    const source = `
        208,L8: 000 00 t1 L9 2   ; comment
        209,L9: L8 t1 t1 L8 5-
        2C8,t1: 003 01 L8 L9 F
    `;
    // The first and third are also how the printout of the real run shows such orders.
    assert.deepEqual(words(source), [
        "00000B22092+",
        "822C8B22085-",
        "00301822 09F+".replace(" ", ""),
    ]);
});

test("cells and line numbers are kept for the reader", () => {
    const [first, second] = assemble("; note\n010: 1\n\n011: 2");
    assert.deepEqual([first.cell, first.line], [0x10, 2]);
    assert.deepEqual([second.cell, second.line], [0x11, 4]);
});

test("mistakes are reported with their line", () => {
    assert.throws(
        () => assemble("000: 1\n001: what is this"),
        /Line 2: cannot understand/,
    );
    assert.throws(
        () => assemble("000,L0: L1 00 000 00 5"),
        /Line 1: no line is labeled "L1"/,
    );
    assert.throws(() => assemble("000: 400 000 000 000 5"), /Line 1: 400 is past/);
});
