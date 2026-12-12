/**
 * Run a program without a control panel:
 *
 *     npm run program -- programs/triangular-numbers.txt
 */

import { readFileSync } from "node:fs";
import { assemble } from "../src/assembler.ts";
import { Seac } from "../src/seac.ts";

const file = process.argv[2] ?? "programs/triangular-numbers.txt";
const seac = new Seac();

seac.bus.watch((event) => {
    if (event.kind === "halt") {
        console.log(`[SEAC halted: ${event.reason}]`);
    }
    if (event.kind === "waiting") {
        console.log(`[SEAC is waiting for a word from ${event.unit}]`);
    }
});

const program = assemble(readFileSync(file, "utf8"));
seac.inputOutput.drive("IN").load(program.map((line) => line.word));

seac.manual.runHalt = "RUN";
seac.manual.start();
seac.manual.run();

console.log(seac.inputOutput.teletype.paper.join("\n"));
