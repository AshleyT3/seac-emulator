/** What the page says SEAC is doing, has done, and will do next. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { summarize } from "../src/describe.ts";
import { Instruction, Operation } from "../src/instruction.ts";
import { progressOf } from "../src/progress.ts";
import { Seac } from "../src/seac.ts";
import { Word } from "../src/word.ts";
import { pressStart, seacWith } from "./helpers.ts";

test("an instruction that waits for a word is not done", () => {
    const seac = seacWith("decimal-and-binary.txt");
    pressStart(seac);

    assert.deepEqual(progressOf(seac), {
        state: "doing",
        cell: 0x020,
        next: [0x021],
        phasesDone: 3,
        waiting: true,
    });
});

test("after a halt, the instruction is done and the next may be far away", () => {
    const seac = seacWith("decimal-and-binary.txt");
    pressStart(seac);
    seac.manual.runHalt = "HALT";
    seac.teletype.type("1954");
    pressStart(seac);
    seac.manual.run();
    assert.equal(progressOf(seac).cell, 0x020);
    pressStart(seac);

    assert.deepEqual(progressOf(seac), {
        state: "done",
        cell: 0x021,
        next: [0x100],
        phasesDone: 4,
        waiting: false,
    });
});

test("a comparison has two possible next cells until phase 3 is done", () => {
    const seac = new Seac();
    seac.bus.poke(
        0,
        Instruction.encode(1, 2, 0x300, 0x200, Operation.CompareAlgebraic),
    );
    seac.bus.poke(2, Word.parse("5"));
    seac.manual.haltPhase = "SINGLE";

    const next = [];
    for (let phase = 1; phase <= 4; phase++) {
        pressStart(seac);
        next.push(progressOf(seac).next);
    }
    assert.deepEqual(next, [[0x200, 0x300], [0x200, 0x300], [0x300], [0x300]]);
});

test("the switches can choose the next instruction", () => {
    const seac = new Seac();
    assert.equal(progressOf(seac).state, "nothing");
    assert.deepEqual(progressOf(seac).next, [0]);

    seac.manual.instruction = "INSERT";
    assert.deepEqual(progressOf(seac).next, []);
    seac.devices.get("IN").load([Word.parse("00000080022")]);
    pressStart(seac);
    assert.equal(progressOf(seac).state, "done");
    assert.equal(progressOf(seac).cell, undefined);

    seac.manual.instruction = "NORMAL";
    pressStart(seac);
    assert.equal(progressOf(seac).cell, 0);
    assert.deepEqual(progressOf(seac).next, [0x002]);
    seac.manual.address = "ZERO";
    assert.deepEqual(progressOf(seac).next, [0]);

    seac.manual.clearControl();
    assert.equal(progressOf(seac).state, "nothing");
});

test("a short summary of an instruction", () => {
    const rows = [
        ["00301034210", "Read 1 word from TEL → [00D]"],
        ["08C1003D005", "[023] + [010] → [00F]"],
        ["0030103422F", "Print 1 word from [00D] on TEL"],
        ["00000040010", "Read 8 words → [010]"],
        ["A3A8E842143", "[28E] → [210]"],
        ["8428D84213D", "If |[210]| < |[28D]|, go to 210"],
    ];
    for (const [word, expected] of rows) {
        assert.equal(summarize(new Instruction(Word.parse(word))), expected);
    }
});
