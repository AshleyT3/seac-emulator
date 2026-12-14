/** The program library: its steps for running each program, and the cells it watches. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assemble } from "../src/assembler.ts";
import { PROGRAMS, type Program } from "../src/page/programs.ts";
import { RunSteps } from "../src/page/run-steps.ts";
import { Seac } from "../src/seac.ts";
import { WatchedCells } from "../src/watched-cells.ts";
import { pressStart } from "./helpers.ts";

/** What a visitor types at the steps that ask for it. */
const TYPED: Record<string, string[]> = {
    "kirsch-ai.txt": Array(100).fill("1"),
    "decimal-and-binary.txt": ["1954"],
    "square-root.txt": ["20000000000"],
};

function load(seac: Seac, program: Program): void {
    for (const { file, unit } of program.tapes) {
        const source = readFileSync(`programs/${file}`, "utf8");
        seac.devices.get(unit).load(assemble(source).map(({ word }) => word));
    }
}

/** Set SEAC up for the program, as the page does. Press START to begin. */
function setUp(program: Program): Seac {
    const seac = new Seac();
    const haltPhase = program.settings.find(({ name }) => name === "HALT PHASE");

    load(seac, program);
    seac.manual.runHalt = "RUN";
    seac.manual.haltPhase = haltPhase?.value === "NORMAL" ? "NORMAL" : "BREAKPOINT";
    return seac;
}

for (const program of PROGRAMS) {
    test(`${program.title}: following the steps gets to the last one`, () => {
        const seac = setUp(program);
        const run = new RunSteps(seac, () => true);
        run.follow(program.steps);

        for (const { text } of program.steps) {
            if (text.startsWith("Press START")) {
                assert.equal(seac.manual.running, false);
                pressStart(seac);
            } else {
                for (const word of TYPED[program.tapes[0].file]) {
                    if (seac.manual.running) {
                        seac.teletype.type(word);
                        pressStart(seac);
                    }
                }
            }
        }
        // A step with no end is one to go on with for as long as the visitor likes.
        const last = program.steps.filter(({ until }) => until !== undefined).length;
        assert.equal(run.stepsDone, last);
    });
}

test("steps wait for a clear memory and for the tapes", () => {
    const [program] = PROGRAMS;
    const seac = setUp(program);
    const unread = seac.devices.get("IN").wordsWaiting;
    const run = new RunSteps(
        seac,
        () => seac.devices.get("IN").wordsWaiting === unread,
    );

    run.follow(program.steps);
    assert.deepEqual([run.isClear, run.isLoaded, run.stepsDone], [true, true, 0]);

    pressStart(seac);
    run.refresh();
    assert.deepEqual([run.isClear, run.isLoaded, run.stepsDone], [true, true, 1]);

    // Now the tape is read, and the program is still in memory.
    seac.manual.clearControl();
    run.refresh();
    assert.deepEqual([run.isClear, run.isLoaded, run.stepsDone], [false, false, 0]);

    seac.manual.clearMemory();
    load(seac, program);
    run.refresh();
    assert.deepEqual([run.isClear, run.isLoaded, run.stepsDone], [true, true, 0]);
});

test("in Kirsch's game, SEAC wins a toss when its guess was the same", () => {
    const program = PROGRAMS.find(({ title }) => title.startsWith("Coin"))!;
    const seac = setUp(program);
    const watched = new WatchedCells(seac.bus);
    watched.watch(program.watch);

    const inCell = (name: string) =>
        watched.look(program.watch.find((cell) => cell.name === name)!.cell);

    for (let count = 0; count < 3; count++) {
        pressStart(seac);
    }
    assert.equal(inCell("Your toss").now, undefined);

    let seacsWins = 0n;
    let tosses = 0n;

    for (const toss of "110100110110001011") {
        const guess = inCell("SEAC's guess").now!.value;
        seac.teletype.type(toss);
        pressStart(seac);

        tosses++;
        seacsWins += guess === BigInt(toss) ? 1n : 0n;
        assert.equal(inCell("SEAC's guess").before!.value, guess);
        assert.equal(inCell("Your toss").now!.value, BigInt(toss));
        assert.equal(inCell("Tosses so far").now!.value, tosses);
        assert.equal(inCell("SEAC's wins").now!.value, seacsWins);
        assert.equal(inCell("Your wins").now!.value, tosses - seacsWins);
    }
});
