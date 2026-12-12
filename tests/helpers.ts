import { readFileSync } from "node:fs";
import { assemble } from "../src/assembler.ts";
import { Instruction } from "../src/instruction.ts";
import { Seac } from "../src/seac.ts";
import { Word } from "../src/word.ts";

/** Cells used by `calculate`. */
const ALPHA = 0x100;
const BETA = 0x101;
const GAMMA = 0x102;
const DELTA = 0x103;

/** Carry out one instruction on these operands, then say what happened. */
export function calculate(
    operation: number,
    alpha: string,
    beta: string,
    gamma: string = "0+",
): { result: string; next: "gamma" | "delta" } {
    const seac = new Seac();

    seac.bus.writeMemory(
        0,
        Instruction.encode(ALPHA, BETA, GAMMA, DELTA, operation),
        "test",
    );
    seac.bus.writeMemory(ALPHA, Word.parse(alpha), "test");
    seac.bus.writeMemory(BETA, Word.parse(beta), "test");
    seac.bus.writeMemory(GAMMA, Word.parse(gamma), "test");

    seac.manual.start();
    seac.manual.run();
    const result = seac.bus.peek(GAMMA).toString();

    seac.manual.start();
    seac.manual.run();
    return { result, next: seac.control.cell === GAMMA ? "gamma" : "delta" };
}

/** A machine with a program on the IN drive, set to RUN. Press START to begin. */
export function seacWith(programFile: string): Seac {
    const seac = new Seac();
    const source = readFileSync(`programs/${programFile}`, "utf8");

    seac.inputOutput.drive("IN").load(assemble(source).map((line) => line.word));
    seac.manual.runHalt = "RUN";
    return seac;
}

/** Press START and let SEAC run. Fails if it has not stopped after a long time. */
export function pressStart(seac: Seac): void {
    seac.manual.start();
    seac.manual.run(1_000_000);

    if (seac.manual.running && !seac.bus.waiting) {
        throw new Error("SEAC is still running");
    }
}
