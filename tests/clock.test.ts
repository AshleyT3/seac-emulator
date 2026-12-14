/** Moving SEAC on one step at a time. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { Clock } from "../src/page/clock.ts";
import { seacWith } from "./helpers.ts";

test("a phase step runs one phase", () => {
    const seac = seacWith("triangular-numbers.txt");
    const clock = new Clock(seac, () => false);

    for (const next of [2, 3, 4, 1, 2]) {
        clock.stepPhase();
        assert.equal(seac.control.phase, next);
    }
});

test("an instruction step stops before phase 1, from wherever it starts", () => {
    const seac = seacWith("triangular-numbers.txt");
    const clock = new Clock(seac, () => false);

    clock.stepInstruction(); // an empty memory reads the first eight words
    assert.equal(seac.control.phase, 1);
    clock.stepInstruction();
    assert.equal(seac.control.cell, 0);

    clock.stepPhase();
    clock.stepPhase();
    assert.equal(seac.control.cell, 1);
    clock.stepInstruction();
    assert.equal(seac.control.phase, 1);
    assert.equal(seac.control.cell, 1);
});

test("a step starts SEAC again after a halt, but time alone does not move it", () => {
    const seac = seacWith("triangular-numbers.txt");
    seac.manual.runHalt = "HALT";
    const clock = new Clock(seac, () => false);

    clock.stepInstruction();
    assert.equal(seac.manual.running, false);
    clock.stepPhase();
    clock.tick(100);
    clock.tick(10_000);
    assert.equal(seac.control.phase, 2);
});

test("a step waits for a typed word, and typing it finishes the instruction", () => {
    const seac = seacWith("decimal-and-binary.txt");
    const clock = new Clock(seac, () => false);

    while (!seac.bus.waiting) {
        clock.stepInstruction();
    }
    clock.stepInstruction();
    assert.equal(seac.control.cell, 0x020);
    assert.equal(seac.bus.waiting, true);

    seac.teletype.type("1954");
    clock.tick(100);
    assert.equal(seac.bus.waiting, false);
    assert.equal(seac.control.phase, 1);
    assert.equal(seac.control.cell, 0x020);
});

test("SEAC does not step while the teletype is printing", () => {
    const seac = seacWith("triangular-numbers.txt");
    let printing = false;
    const clock = new Clock(seac, () => printing);
    clock.stepPhase();
    printing = true;
    clock.stepInstruction();

    assert.equal(seac.control.phase, 2);
});
