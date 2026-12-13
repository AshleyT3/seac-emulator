/** Starting, halting, the phases, and input and output. */

import assert from "node:assert/strict";
import { test } from "node:test";
import type { BusEvent } from "../src/bus.ts";
import { Instruction, Operation } from "../src/instruction.ts";
import { InputOutputDevice } from "../src/input-output-devices.ts";
import { Seac } from "../src/seac.ts";
import { Word } from "../src/word.ts";
import { pressStart } from "./helpers.ts";

test("START on a cleared machine reads eight words into cells 000 to 007", () => {
    const seac = new Seac();
    seac.devices
        .get("IN")
        .load([1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n].map((n) => new Word(n)));

    seac.manual.start();
    seac.manual.run();

    assert.equal(seac.bus.peek(0).value, 1n);
    assert.equal(seac.bus.peek(7).value, 8n);
    assert.equal(seac.bus.peek(8).value, 0n);
    assert.equal(seac.manual.running, false, "RUN-HALT was on HALT");
});

test("beta arrives in phase 2, alpha in phase 3, and the result leaves in phase 4", () => {
    const seac = new Seac();
    seac.bus.poke(0, Instruction.encode(0x10, 0x210, 0x12, 1, Operation.Add));

    const seen: string[] = [];
    seac.bus.watch((event: BusEvent) => {
        if (event.kind === "transfer") {
            seen.push(`${event.cell.toString(16)}: ${event.from} to ${event.to}`);
        } else if (event.kind === "phase") {
            seen.push(`phase ${event.phase} done`);
        }
    });
    seac.manual.start();
    seac.manual.run();

    assert.deepEqual(seen, [
        "0: acoustic memory to control unit",
        "phase 1 done",
        "210: electrostatic memory to arithmetic unit",
        "phase 2 done",
        "10: acoustic memory to arithmetic unit",
        "phase 3 done",
        "12: arithmetic unit to acoustic memory",
        "phase 4 done",
    ]);
});

test("logical transfer: the memory keeps the rest of gamma, so gamma is never fetched", () => {
    // Gamma is in acoustic memory, then in electrostatic memory.
    for (const gamma of [0x012, 0x212]) {
        const seac = new Seac();
        seac.bus.poke(
            0,
            Instruction.encode(0x10, 0x11, gamma, 1, Operation.LogicalTransfer),
        );
        seac.bus.poke(0x10, Word.parse("12345678ABC-"));
        seac.bus.poke(0x11, Word.parse("00000FFFFFF-"));
        seac.bus.poke(gamma, Word.parse("99999999999+"));

        const fetched: number[] = [];
        seac.bus.watch((event: BusEvent) => {
            if (event.kind === "transfer" && event.to === "arithmetic unit") {
                fetched.push(event.cell);
            }
        });
        pressStart(seac);

        assert.equal(String(seac.bus.peek(gamma)), "99999678ABC-");
        assert.deepEqual(fetched, [0x11, 0x10]);
    }
});

test("input waits for the keyboard and carries on with the next word typed", () => {
    const seac = new Seac();
    seac.selection.inputUnit = "TEL";

    seac.manual.start();
    seac.manual.run();
    assert.equal(seac.bus.waiting, true);

    for (let n = 1; n <= 8; n++) {
        assert.equal(seac.manual.running, true);
        seac.teletype.type(`${n}-`);
        seac.manual.run();
    }
    assert.equal(seac.bus.waiting, false);
    assert.equal(seac.manual.running, false);
    assert.equal(seac.bus.peek(7).toString(), "00000000008-");
});

test("an instruction can name the unit, in place of the switch", () => {
    const seac = new Seac();
    const out = new InputOutputDevice("OUT");
    seac.devices.add(out);

    // Output one word (beta is odd) to unit 06, OUT.
    seac.bus.poke(
        0,
        Instruction.encode(0b001, 0b10_0000_0001, 0x20, 1, Operation.Output),
    );
    seac.bus.poke(0x20, Word.parse("ABC-"));
    seac.manual.start();
    seac.manual.run();

    assert.deepEqual(out.words.map(String), ["00000000ABC-"]);
    assert.deepEqual(seac.teletype.paper, []);
});

test("a unit with nothing connected halts SEAC, which goes on once it is turned", () => {
    const seac = new Seac();
    const reasons: string[] = [];
    seac.bus.watch((event) => {
        if (event.kind === "halt") {
            reasons.push(event.reason);
        }
    });
    seac.bus.poke(0, Instruction.encode(0, 1, 0x20, 1, Operation.Output));
    seac.bus.poke(0x20, Word.parse("ABC"));
    seac.selection.outputUnit = "PP1";
    seac.manual.start();
    seac.manual.run();
    assert.equal(seac.manual.running, false);

    seac.manual.printOut = "GAMMA";
    seac.manual.start();
    assert.equal(seac.manual.running, false);
    assert.deepEqual(reasons, Array(2).fill("Nothing is connected to PP1"));

    seac.manual.printOut = "NORMAL";
    seac.selection.outputUnit = "TEL";
    seac.manual.start();
    seac.manual.run();
    assert.deepEqual(seac.teletype.paper, ["00000000ABC "]);
});

test("reverse goes back so that words can be read again", () => {
    const device = new InputOutputDevice("IN");
    device.load([new Word(1n), new Word(2n)]);
    device.read();
    device.read();
    device.reverse(1);
    assert.equal(device.read()?.value, 2n);
    device.reverse(8);
    assert.equal(device.read()?.value, 1n);
});

test("HALT PHASE decides which instructions halt the machine", () => {
    const cellsWhereHalted = (haltPhase: "NORMAL" | "BREAKPOINT"): number => {
        const seac = new Seac();
        seac.manual.runHalt = "RUN";
        seac.manual.haltPhase = haltPhase;
        seac.bus.poke(0, Instruction.encode(0, 0, 0x20, 1, Operation.Add, true));
        seac.bus.poke(1, Instruction.encode(0, 1, 0x20, 2, Operation.Output, true));
        pressStart(seac);
        return seac.control.cell;
    };
    assert.equal(cellsWhereHalted("BREAKPOINT"), 0);
    assert.equal(cellsWhereHalted("NORMAL"), 1);

    const seac = new Seac();
    seac.manual.haltPhase = "SINGLE";
    for (const next of [2, 3, 4, 1]) {
        seac.bus.poke(0, Instruction.encode(0, 0, 0x20, 0, Operation.Add));
        pressStart(seac);
        assert.equal(seac.control.phase, next);
    }
});

test("operation 6 files its own address and the last one's, as on the 1956 printout", () => {
    const seac = new Seac();
    seac.manual.runHalt = "RUN";
    const put = (cell: number, word: Word) => seac.bus.poke(cell, word);
    put(0x000, Instruction.encode(0, 0, 0x20, 0x00c, Operation.Add));
    put(0x00c, Instruction.encode(0, 0, 0x20, 0x008, Operation.Add));
    put(0x008, Instruction.encode(0, 0, 0x17, 0x009, Operation.File, true));
    pressStart(seac);

    assert.equal(seac.bus.peek(0x17).toString(), "0FFFF00800C+");
});

test("what is not emulated halts the machine and says why", () => {
    const seac = new Seac();
    const reasons: string[] = [];
    seac.bus.watch((event) => event.kind === "halt" && reasons.push(event.reason));
    // Eight words (beta is even) starting at cell 021.
    seac.bus.poke(0, Instruction.encode(0, 0, 0x21, 1, Operation.Output));
    pressStart(seac);
    assert.match(reasons[0], /not a multiple of 8/);
});
