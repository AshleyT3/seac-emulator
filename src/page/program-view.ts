/**
 * Shows the program in memory, one instruction on a line, the way a debugger does. It marks
 * the instruction SEAC is doing, or has just done, and the one that comes next.
 */

import { cellName, describe, summarize } from "../describe.ts";
import { Instruction } from "../instruction.ts";
import { progressOf, type Progress } from "../progress.ts";
import type { Seac } from "../seac.ts";
import { Word } from "../word.ts";

const CELLS = 0x400;

/** How many instructions to show under "Coming next". */
const COMING_SHOWN = 3;

/** While SEAC runs, show it this often. Any faster would only be a blur. */
const MILLISECONDS_BETWEEN_VIEWS = 200;

/** How many lines to leave above an instruction when the list moves to it. */
const LINES_ABOVE = 4;

const NO_CELL_NEXT = {
    INSERT: "INSTRUCTION is on INSERT, so START will read one word into cell 000.",
    HOLD: "INSTRUCTION is on HOLD, so START will do the same instruction again.",
    CLEAR: "INSTRUCTION is on CLEAR, so START will read eight words into cells 000 to 007.",
};

type Mark = "" | "doing" | "done" | "next" | "next?";

/** Change the text only if it is different, so that text a visitor has selected stays so. */
function setText(element: Element, text: string): void {
    if (element.textContent !== text) {
        element.textContent = text;
    }
}

/** One instruction in the list. */
class Line {
    readonly row: HTMLTableRowElement = document.createElement("tr");

    #word: Word | undefined;

    constructor() {
        for (let i = 0; i < 5; i++) {
            this.row.insertCell();
        }
    }

    show(cell: number | undefined, word: Word, mark: Mark): void {
        const [markCell, number, digits, meaning, next] = this.row.cells;

        setText(markCell, mark);
        setText(number, cell === undefined ? "" : cellName(cell));
        this.row.classList.toggle("current", mark === "doing" || mark === "done");
        this.row.classList.toggle("next", mark === "next" || mark === "next?");

        if (word !== this.#word) {
            const instruction = new Instruction(word);

            this.#word = word;
            this.row.title = describe(instruction);
            this.row.classList.toggle("empty", word.digits === 0n);
            setText(digits, word.toString());
            setText(meaning, summarize(instruction));
            setText(next, cellName(instruction.delta));
        }
    }
}

export class ProgramView {
    #seac: Seac;
    #isPrinting: () => boolean;

    #counter: HTMLElement;
    #follow: HTMLInputElement;
    #listing: HTMLElement;
    #meaning: HTMLElement;
    #noCell: HTMLElement;
    #phases: HTMLElement[];

    /** A line for every cell in memory. */
    #lines: Line[];
    #coming: Line[];

    #lastView: number = -Infinity;
    #scrolledTo: number = 0;

    constructor(section: HTMLElement, seac: Seac, isPrinting: () => boolean) {
        const addLines = (selector: string, count: number): Line[] => {
            const lines = Array.from({ length: count }, () => new Line());
            section.querySelector(selector)!.append(...lines.map(({ row }) => row));
            return lines;
        };

        this.#seac = seac;
        this.#isPrinting = isPrinting;
        this.#counter = section.querySelector<HTMLElement>(".counter")!;
        this.#follow = section.querySelector<HTMLInputElement>("[name=follow]")!;
        this.#listing = section.querySelector<HTMLElement>(".listing")!;
        this.#meaning = section.querySelector<HTMLElement>(".meaning")!;
        this.#noCell = section.querySelector<HTMLElement>(".no-cell")!;
        this.#phases = [...section.querySelectorAll<HTMLElement>(".phases li")];
        this.#lines = addLines(".listing tbody", CELLS);
        this.#coming = addLines(".coming tbody", COMING_SHOWN);

        // If the visitor scrolls away to read something else, let them.
        this.#listing.addEventListener("scroll", () => {
            if (Math.abs(this.#listing.scrollTop - this.#scrolledTo) > 1) {
                this.#follow.checked = false;
            }
        });
    }

    refresh(now: number): void {
        const { bus, control, manual } = this.#seac;
        const isMoving = manual.running && !bus.waiting;

        if (isMoving && now - this.#lastView < MILLISECONDS_BETWEEN_VIEWS) {
            return;
        }
        this.#lastView = now;

        const progress = progressOf(this.#seac, this.#isPrinting());

        setText(this.#counter, cellName(control.cell));
        setText(this.#meaning, this.#sayWhatItDoes(progress));
        this.#showLines(progress);
        this.#showComing(progress);
        this.#showPhases(progress);

        if (this.#follow.checked) {
            this.#scrollTo(progress.cell ?? progress.next[0] ?? 0);
        }
    }

    /**
     * This is about the instruction SEAC holds. The cell it came from may have changed since
     * then, and an instruction from the INSTRUCTION switch has no cell.
     */
    #sayWhatItDoes({ state, cell }: Progress): string {
        const { instruction } = this.#seac.bus;

        if (state === "nothing") {
            return "SEAC has no instruction yet.";
        }
        const from = cell === undefined ? "the INSTRUCTION switch" : cellName(cell);
        const start = state === "doing" ? "Doing" : "Done";
        return `${start}: ${instruction.word} from ${from}. ${describe(instruction)}`;
    }

    #showLines(progress: Progress): void {
        this.#lines.forEach((line, cell) => {
            line.show(cell, this.#seac.bus.peek(cell), this.#markFor(cell, progress));
        });
    }

    #markFor(cell: number, { state, cell: current, next }: Progress): Mark {
        if (cell === current && state !== "nothing") {
            return state;
        }
        if (next.includes(cell)) {
            return next.length === 1 ? "next" : "next?";
        }
        return "";
    }

    /** The next instruction and the ones after it, or both choices of a comparison. */
    #showComing({ next }: Progress): void {
        const { bus, manual } = this.#seac;
        const isChoice = next.length > 1;

        this.#coming.forEach(({ row }, i) => {
            row.hidden = next.length === 0 || (isChoice && i >= next.length);
        });
        this.#coming.forEach((line, i) => {
            if (!line.row.hidden) {
                const cell = isChoice ? next[i] : (next[0] + i) % CELLS;
                line.show(
                    cell,
                    bus.peek(cell),
                    isChoice ? "next?" : i === 0 ? "next" : "",
                );
            }
        });
        setText(
            this.#noCell,
            manual.instruction === "NORMAL" ? "" : NO_CELL_NEXT[manual.instruction],
        );
    }

    #showPhases({ phasesDone, waiting, state }: Progress): void {
        this.#phases.forEach((item, i) => {
            item.classList.toggle("done", i < phasesDone);
            item.classList.toggle("now", waiting && i === phasesDone);
            item.classList.toggle(
                "next",
                state === "doing" && !waiting && i === phasesDone,
            );
        });
    }

    /** If this cell is out of sight, move the list to show it. */
    #scrollTo(cell: number): void {
        const { row } = this.#lines[cell];
        const height = row.offsetHeight;
        const top = this.#listing.scrollTop + height; // The headings cover one line.
        const bottom = this.#listing.scrollTop + this.#listing.clientHeight;

        // Keep one more line in sight, as the next instruction is usually there.
        if (row.offsetTop < top || row.offsetTop + 2 * height > bottom) {
            this.#listing.scrollTop = row.offsetTop - (LINES_ABOVE + 1) * height;
        }
        this.#scrolledTo = this.#listing.scrollTop;
    }
}
