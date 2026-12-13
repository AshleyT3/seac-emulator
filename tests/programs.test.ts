/** Whole programs, checked against the 2008 applet and against SEAC itself. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Seac } from "../src/seac.ts";
import { pressStart, seacWith } from "./helpers.ts";

const fixture = (name: string): string[] =>
    readFileSync(`tests/fixtures/${name}`, "utf8").trim().split(/\r?\n/);

test("Triangular Numbers prints the same 100 values as the 2008 applet", () => {
    const seac = seacWith("triangular-numbers.txt");
    pressStart(seac);

    assert.deepEqual(
        seac.selection.teletype.paper.map((line) => line.trim()),
        fixture("triangular-numbers-from-2008-applet.txt"),
    );
});

/** Type each number, and give what SEAC prints for it. */
function answers(seac: Seac, numbers: string[]): string[][] {
    const { teletype } = seac.selection;

    return numbers.map((number) => {
        teletype.type(number);
        const alreadyPrinted = teletype.paper.length;
        pressStart(seac);
        return teletype.paper.slice(alreadyPrinted).map((line) => line.trim());
    });
}

test("the 1952 library routines turn decimal into binary and back", () => {
    const seac = seacWith("decimal-and-binary.txt");
    pressStart(seac);

    assert.deepEqual(answers(seac, ["1954", "0", "25-", "99999999999"]), [
        ["000000007A2", "00000001954"],
        ["00000000000", "00000000000"],
        ["00000000019-", "00000000025-"],
        ["0174876E7FF", "99999999999"],
    ]);
});

test("the square root program is right to ten decimal places", () => {
    const seac = seacWith("square-root.txt");
    pressStart(seac);

    assert.deepEqual(
        answers(seac, ["20000000000", "30000000000", "05000000000", "00000000000"]),
        [["14142135624"], ["17320508076"], ["07071067812"], ["00000000000"]],
    );
    assert.deepEqual(answers(seac, ["40000000000"]), [["40000000000"]]);
    assert.equal(seac.manual.running, false, "4 is too large, so SEAC halts");
});

/**
 * Load Russell Kirsch's program and type the eight words it asks for. The values
 * are the ones used on the real SEAC, as far as its printout shows them.
 */
function startKirschProgram(): Seac {
    const seac = seacWith("kirsch-ai.txt");
    pressStart(seac); // loads the program
    pressStart(seac); // prints the sum of the program
    pressStart(seac); // asks for eight words
    for (const word of ["25", "1", "0B1A2BC2EC5", "20", "1", "F", "20000000000", "0"]) {
        seac.selection.teletype.type(word);
    }
    return seac;
}

test("Kirsch's program loads, and its sum matches the 2008 applet", () => {
    const seac = startKirschProgram();
    assert.deepEqual(seac.selection.teletype.paper.slice(0, 2), [
        "00301018020 ",
        "9E4159A7CDE ",
    ]);
    assert.equal(seac.bus.waiting, true);
});

/**
 * The fixture was copied by hand from the paper SEAC printed as it ran this program.
 * Each line has the cell, the instruction in it, and what was in gamma afterward.
 * Every line must turn up in our run, in the same order.
 */
test("Kirsch's program does what it did on the real SEAC", () => {
    const seac = startKirschProgram();
    seac.manual.haltPhase = "NONE";

    const ran: { cell: string; instruction: string; gamma: string }[] = [];
    seac.bus.watch((event) => {
        if (event.kind === "phase" && event.phase === 4) {
            const { word, gamma } = seac.bus.instruction;
            ran.push({
                cell: seac.control.cell.toString(16).toUpperCase().padStart(3, "0"),
                instruction: word.toString(),
                gamma: seac.bus.peek(gamma).toString(),
            });
        }
    });

    seac.manual.start();
    for (let count = 0; seac.control.cell !== 0x219; count++) {
        assert.ok(count < 10_000, "never reached cell 219");
        seac.manual.run(1);
    }
    seac.manual.run(3);

    let position = 0;
    for (const line of printedBySeac()) {
        const found = ran.findIndex(
            (step, index) =>
                index >= position &&
                step.cell === line.cell &&
                step.instruction === line.instruction &&
                (line.gamma === undefined || step.gamma === line.gamma),
        );
        assert.notEqual(found, -1, `not in our run: ${JSON.stringify(line)}`);
        position = found + 1;
    }
});

/**
 * The part of the printout that covers Kirsch's program, up to its exit at 219.
 *
 * Lines 35 to 44 of the copy are left out. They repeat lines 25 to 34, because the two
 * scanned pages overlap.
 *
 * The instruction in cell 219 is plus on the printout, but minus on Kirsch's coding
 * sheet, which our copy of the program follows.
 */
function printedBySeac() {
    const lines = fixture("kirsch-ai-automonitor.csv");
    lines.splice(34, 10);

    const rows = lines.map((line) => line.split(","));
    const first = rows.findIndex(([cell]) => cell === "20F");
    const last = rows.findIndex(([cell]) => cell === "219");

    return rows
        .slice(first, last + 1)
        .filter(([cell]) => cell !== "")
        .map(([cell, , instruction, sign, gamma, gammaSign]) => ({
            cell,
            instruction:
                instruction.toUpperCase() + (cell === "219" ? "-" : sign || "+"),
            gamma: gamma === "" ? undefined : gamma.toUpperCase() + (gammaSign || "+"),
        }));
}
