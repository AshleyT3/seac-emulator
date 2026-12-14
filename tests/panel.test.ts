/** The control panel's switches and buttons, checked against NBS Technical Memorandum 1. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { Instruction, Operation } from "../src/instruction.ts";
import { Seac } from "../src/seac.ts";
import { Word } from "../src/word.ts";
import { pressStart, seacWith } from "./helpers.ts";

const put = (seac: Seac, cell: number, word: Word | string): void =>
    seac.bus.poke(cell, typeof word === "string" ? Word.parse(word) : word);

test("INSTRUCTION on INSERT reads one word into cell 000, ready to be performed", () => {
    const seac = new Seac();
    seac.devices.get("IN").load([Word.parse("5"), Word.parse("6")]);
    seac.manual.runHalt = "RUN"; // INSERT halts anyway
    seac.manual.instruction = "INSERT";
    pressStart(seac);

    assert.equal(seac.bus.peek(0).value, 5n);
    assert.equal(seac.bus.peek(1).value, 0n);
    assert.equal(seac.control.addressSelector.nextCell, 0);
    assert.equal(seac.manual.running, false);
});

test("INSERT with WORD BLOCK on EIGHT reads eight words on top of each other", () => {
    const seac = new Seac();
    seac.devices
        .get("IN")
        .load([1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n].map((n) => new Word(n)));
    seac.manual.instruction = "INSERT";
    seac.bus.wordBlock = "EIGHT";
    pressStart(seac);

    assert.equal(seac.bus.peek(0).value, 8n);
    assert.equal(seac.bus.peek(1).value, 0n);
});

test("INSTRUCTION on CLEAR reads eight words, and on HOLD repeats the instruction", () => {
    const seac = new Seac();
    seac.devices
        .get("IN")
        .load([1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n].map((n) => new Word(n)));
    seac.manual.instruction = "CLEAR";
    pressStart(seac);
    assert.equal(seac.bus.peek(7).value, 8n);

    put(seac, 0, Instruction.encode(1, 0x10, 0x10, 5, Operation.Add));
    seac.manual.instruction = "NORMAL";
    pressStart(seac);
    seac.manual.instruction = "HOLD";
    pressStart(seac);
    pressStart(seac);
    assert.equal(seac.bus.peek(0x10).value, 6n, "added 2 three times");
    assert.equal(seac.control.cell, 0);
});

test("ADDRESS on ZERO goes to cell 000 and halts", () => {
    const seac = new Seac();
    put(seac, 0, Instruction.encode(0, 0, 0x10, 0x55, Operation.Add));
    pressStart(seac);
    assert.equal(seac.control.addressSelector.nextCell, 0x55);

    seac.manual.runHalt = "RUN";
    seac.manual.address = "ZERO";
    pressStart(seac);
    assert.equal(seac.control.cell, 0);
});

test("the MEMORY switch moves every cell into one memory, and chooses what to clear", () => {
    const seac = new Seac();
    put(seac, 0x010, "1");
    put(seac, 0x210, "2");

    seac.bus.memorySwitch = "ACOUSTIC";
    assert.equal(seac.bus.peek(0x210).value, 1n);
    seac.bus.memorySwitch = "ELECTROSTATIC";
    assert.equal(seac.bus.peek(0x010).value, 2n);

    seac.manual.clearMemory();
    seac.bus.memorySwitch = "NORMAL";
    assert.equal(seac.bus.peek(0x010).value, 1n);
    assert.equal(seac.bus.peek(0x210).value, 0n);
});

test("WORD BLOCK on SINGLE reads only one word", () => {
    const seac = new Seac();
    seac.devices.get("IN").load([new Word(1n), new Word(2n)]);
    seac.bus.wordBlock = "SINGLE";
    pressStart(seac);
    assert.equal(seac.bus.peek(0).value, 1n);
    assert.equal(seac.bus.peek(1).value, 0n);
});

test("PRINT OUT prints without doing anything else", () => {
    const seac = new Seac();
    put(seac, 0, Instruction.encode(0, 0, 0x10, 5, Operation.Add));
    pressStart(seac);
    put(seac, 0x10, "ABC-");
    put(seac, 0x17, "7");

    seac.manual.printOut = "INSTRUCTION";
    pressStart(seac);
    seac.manual.printOut = "GAMMA";
    pressStart(seac);
    assert.deepEqual(seac.teletype.paper, ["00000040055 ", "00000000ABC-"]);

    seac.bus.wordBlock = "EIGHT";
    pressStart(seac);
    assert.equal(seac.teletype.paper.length, 10);
    assert.equal(seac.teletype.paper.at(-1), "00000000007 ");
    assert.equal(seac.control.addressSelector.nextCell, 5, "SEAC is where it was");
});

test("IN-OUT HALT gives up on an input, but only with INSTRUCTION off NORMAL", () => {
    const seac = new Seac();
    pressStart(seac);
    assert.equal(seac.bus.waiting, true);

    seac.manual.haltInputOutput();
    assert.equal(seac.bus.waiting, true);

    seac.manual.instruction = "HOLD";
    seac.manual.haltInputOutput();
    assert.equal(seac.bus.waiting, false);
    assert.equal(seac.manual.running, false);

    pressStart(seac);
    assert.equal(seac.bus.waiting, true, "HOLD tries the same input again");
});

test("while SEAC waits for input, it can tell which word it wants", () => {
    const seac = seacWith("kirsch-ai.txt");
    pressStart(seac);
    pressStart(seac);
    pressStart(seac);
    assert.deepEqual(seac.inputOutput.wordWanted, { number: 1, of: 8 });

    seac.teletype.type("25");
    seac.teletype.type("1");
    seac.manual.run();
    assert.deepEqual(seac.inputOutput.wordWanted, { number: 3, of: 8 });
});

test("CONTROL CLEAR halts SEAC if RUN-HALT is on HALT", () => {
    const seac = new Seac();
    seac.manual.runHalt = "RUN";
    pressStart(seac);
    assert.equal(seac.bus.waiting, true);

    seac.manual.clearControl();
    assert.equal(seac.manual.running, true);

    seac.manual.runHalt = "HALT";
    seac.manual.clearControl();
    assert.equal(seac.manual.running, false);
});

test("a unit switch on OFF makes SEAC wait until it is turned", () => {
    const seac = new Seac();
    put(seac, 0, Instruction.encode(0, 1, 0x10, 1, Operation.Output));
    seac.selection.outputUnit = "OFF";
    pressStart(seac);
    assert.equal(seac.bus.waiting, true);

    seac.selection.outputUnit = "TEL";
    seac.manual.run();
    assert.equal(seac.bus.waiting, false);
    assert.equal(seac.teletype.paper.length, 1);
});

test("the automonitor prints the same lines as SEAC did on May 24, 1956", () => {
    const seac = seacWith("kirsch-ai.txt");
    pressStart(seac);
    pressStart(seac);
    pressStart(seac);
    for (const word of ["25", "1", "0B1A2BC2EC5", "20", "1", "F", "20000000000", "0"]) {
        seac.teletype.type(word);
    }
    seac.teletype.columns = 3;
    seac.teletype.printLetters = false;
    seac.manual.haltPhase = "NONE";
    seac.manual.run(1); // finishes reading the eight words
    seac.automonitor.switch = "BREAKPOINT";
    seac.teletype.reset();
    for (let count = 0; seac.control.cell !== 0x219; count++) {
        assert.ok(count < 10_000, "never reached cell 219");
        seac.manual.run(1);
    }

    // Copied from the scan of the printout.
    for (const line of [
        "0    214213  00000B2E152  00000000000",
        "0    216215  A5A96B3E173  B42.0B02353-",
        "0    227226  A4A.08A229.  B4E90B4E23A",
        "0    239238  B16C5B6E6 5  0000000001E",
    ]) {
        assert.ok(
            seac.teletype.paper.some((printed) => printed.trim() === line),
            line,
        );
    }
});
