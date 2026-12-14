/** Which cells the page says an instruction has read and written. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { Instruction, Operation } from "../src/instruction.ts";
import { Seac } from "../src/seac.ts";
import { TouchedCells } from "../src/touched-cells.ts";
import { Word } from "../src/word.ts";
import { pressStart } from "./helpers.ts";

test("cells read and written by the current instruction only", () => {
    const seac = new Seac();
    const touched = new TouchedCells(seac.bus);
    seac.bus.poke(0, Instruction.encode(0x100, 0x101, 0x102, 1, Operation.Add));
    seac.bus.poke(1, Instruction.encode(0, 0, 0x208, 2, Operation.Input));
    seac.devices
        .get("IN")
        .load([1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n].map((n) => new Word(n)));

    pressStart(seac);
    assert.deepEqual([...touched.read].sort(), [0x100, 0x101]);
    assert.deepEqual([...touched.written], [0x102]);

    pressStart(seac);
    // SEAC gets alpha and beta, both 000 here, though input has no use for them.
    assert.deepEqual([...touched.read], [0]);
    assert.deepEqual(
        [...touched.written],
        [0x208, 0x209, 0x20a, 0x20b, 0x20c, 0x20d, 0x20e, 0x20f],
    );
    assert.equal(touched.lastWritten, 0x20f);
});
