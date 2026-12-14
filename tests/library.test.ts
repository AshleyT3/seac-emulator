/** The program library: its steps for running each program, and the cells it watches. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assemble } from "../src/assembler.ts";
import { PROGRAMS, type Program } from "../src/page/programs.ts";
import { RunSteps } from "../src/page/run-steps.ts";
import { Seac } from "../src/seac.ts";
import { WatchedCells } from "../src/watched-cells.ts";
import { Word } from "../src/word.ts";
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

/** Turn the knobs that a step says to turn. */
function turnKnobs(seac: Seac, text: string): void {
    for (const [, name, value] of text.matchAll(/(INPUT UNIT|INSTRUCTION) to (\w+)/g)) {
        if (name === "INPUT UNIT") {
            seac.selection.inputUnit = value as typeof seac.selection.inputUnit;
        } else {
            seac.manual.instruction = value as typeof seac.manual.instruction;
        }
    }
}

for (const program of PROGRAMS) {
    test(`${program.title}: following the steps gets to the last one`, () => {
        const seac = setUp(program);
        const run = new RunSteps(seac, () => true);
        run.follow(program.steps);

        for (const { text } of program.steps) {
            turnKnobs(seac, text);

            if (/press start/i.test(text)) {
                assert.equal(seac.manual.running, false);
                pressStart(seac);
            } else if (text.startsWith("Type")) {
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

test("Kirsch's 1954 opponent beats SEAC, unless SEAC looks at 5 tosses", () => {
    const program = PROGRAMS.find(({ title }) => title.includes("1954 opponent"))!;

    /** `lookAt` is the starting value in 2C5: a 1 for each toss SEAC looks at. */
    const play = (lookAt: bigint) => {
        const seac = setUp(program);
        const watched = new WatchedCells(seac.bus);
        watched.watch(program.watch);

        let tosses = "";
        seac.bus.watch((event) => {
            if (event.kind === "phase" && event.phase === 1) {
                if (seac.control.cell === 0x20f) {
                    seac.bus.poke(0x2c5, new Word(lookAt));
                }
                if (seac.control.cell === 0x21a) {
                    tosses += seac.bus.peek(0x006).magnitude;
                }
            }
        });
        for (const { text } of program.steps.slice(0, 4)) {
            turnKnobs(seac, text);
            pressStart(seac);
        }
        assert.equal(seac.control.cell, 0x245);
        return {
            tosses,
            seac: watched.look(0x2cc).now!.value,
            opponent: watched.look(0x2cd).now!.value,
        };
    };

    const four = play(0xfn);
    assert.deepEqual([four.seac, four.opponent], [66n, 91n]);

    const five = play(0x1fn);
    assert.deepEqual([five.seac, five.opponent], [43n, 18n]);

    // "Generate all 5 bit combinations once before repeating", as his sheet says.
    const groups = Array.from({ length: 32 }, (_, at) => four.tosses.slice(at, at + 5));
    assert.equal(new Set(groups).size, 32);
    assert.equal(four.tosses.slice(32, 64), four.tosses.slice(0, 32));
});
