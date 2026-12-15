/**
 * The program library: choose a program, set SEAC up for it, and follow the steps for
 * running it. The program itself can be read and changed here too.
 */

import { assemble } from "../assembler.ts";
import type { Seac } from "../seac.ts";
import type { Word } from "../word.ts";
import { WatchedCells, type WatchedCell } from "../watched-cells.ts";
import type { ControlPanel } from "./control-panel.ts";
import {
    PROGRAMS,
    type LoadUnit,
    type Program,
    type Setting,
    type Tape,
} from "./programs.ts";
import { RunSteps } from "./run-steps.ts";
import { setText } from "./set-text.ts";

/** Getting SEAC ready takes the same steps for every program, apart from the settings. */
interface SetupStep {
    text: string;
    isDone: () => boolean;
}

const RUN: Setting = { name: "RUN-HALT", value: "RUN" };

export class Library {
    #seac: Seac;
    #panel: ControlPanel;
    #finishPrinting: () => void;

    #program: Program = PROGRAMS[0];

    /** What is written on each of the program's tapes, with the visitor's changes. */
    #text: Map<Tape, string> = new Map();

    /** The tape shown in the box. */
    #shown: Tape = PROGRAMS[0].tapes[0];

    /** Which tape was last put on each unit, and how many words it had. */
    #loaded: Map<LoadUnit, { tape: Tape | undefined; words: number }> = new Map();

    #run: RunSteps;
    #setup: SetupStep[] = [];

    /** One line for each setup step, then one for each of the program's own. */
    #lines: HTMLLIElement[] = [];
    /** Once the program is under way, this takes the place of the steps that are done. */
    #fold: HTMLLIElement = document.createElement("li");
    #foldButton: HTMLButtonElement = document.createElement("button");
    #isFolded: boolean = true;

    #watched: WatchedCells;
    #rows: WatchRow[] = [];

    #about: HTMLElement;
    #steps: HTMLElement;
    #watch: HTMLTableElement;
    #tape: HTMLSelectElement;
    #source: HTMLTextAreaElement;
    #unit: HTMLSelectElement;
    #result: HTMLElement;

    /** `finishPrinting` has the teletype type whatever it has left, all at once. */
    constructor(
        section: HTMLElement,
        seac: Seac,
        panel: ControlPanel,
        finishPrinting: () => void,
    ) {
        const find = <T extends Element>(selector: string): T =>
            section.querySelector<T>(selector)!;
        const choice = find<HTMLSelectElement>("[name=program]");

        this.#seac = seac;
        this.#panel = panel;
        this.#finishPrinting = finishPrinting;
        this.#run = new RunSteps(seac, () => this.#tapesReady());
        this.#watched = new WatchedCells(seac.bus);

        this.#about = find(".about");
        this.#steps = find(".steps");
        this.#watch = find(".watch");
        this.#tape = find("[name=tape]");
        this.#source = find("textarea");
        this.#unit = find("[name=unit]");
        this.#result = find(".result");

        this.#fold.className = "done fold";
        this.#fold.append(this.#foldButton);
        this.#foldButton.type = "button";
        this.#foldButton.addEventListener("click", () => {
            this.#isFolded = !this.#isFolded;
        });

        for (const { title } of PROGRAMS) {
            choice.add(new Option(title));
        }
        choice.addEventListener("change", () => {
            void this.#open(PROGRAMS[choice.selectedIndex]);
        });
        this.#tape.addEventListener("change", () => {
            this.#show(this.#program.tapes[this.#tape.selectedIndex]);
        });
        this.#source.addEventListener("input", () => {
            this.#text.set(this.#shown, this.#source.value);
        });
        find(".set-up").addEventListener("click", () => this.#setUp());
        find(".load").addEventListener("click", () => this.#loadShown());

        // A link can ask for the first program that uses a tape: "#kirsch-ai" opens the one
        // with kirsch-ai.txt.
        const asked = PROGRAMS.findIndex(({ tapes }) =>
            tapes.some(({ file }) => `#${file}` === `${location.hash}.txt`),
        );
        choice.selectedIndex = Math.max(asked, 0);
        void this.#open(PROGRAMS[choice.selectedIndex]);
    }

    /** Show how far the visitor has gotten, and what is in the watched cells. */
    refresh(): void {
        this.#run.refresh();

        const done = [
            ...this.#setup.map(({ isDone }) => isDone()),
            ...this.#program.steps.map((_, index) => index < this.#run.stepsDone),
        ];
        const next = done.indexOf(false);

        this.#lines.forEach((line, index) => {
            line.classList.toggle("done", done[index]);
            line.ariaCurrent = index === next ? "step" : null;
        });
        this.#foldDone(done);

        for (const row of this.#rows) {
            row.refresh();
        }
        this.#watch.hidden = this.#rows.every(({ row }) => row.hidden);
    }

    /** Leave room for what comes next. The visitor can still look back. */
    #foldDone(done: readonly boolean[]): void {
        const isUnderWay = this.#run.stepsDone > 0;
        const count = done.filter((isDone) => isDone).length;

        this.#fold.hidden = !isUnderWay;
        setText(
            this.#foldButton,
            `${count} steps done. ${this.#isFolded ? "Show" : "Hide"} them`,
        );
        this.#lines.forEach((line, index) => {
            line.hidden = isUnderWay && this.#isFolded && done[index];
        });
    }

    async #open(program: Program): Promise<void> {
        this.#program = program;
        this.#text = new Map();
        this.#result.textContent = "";
        this.#about.textContent = program.about;
        if (program.page !== undefined) {
            // In its own tab, so that a running program is not lost.
            const link = document.createElement("a");
            link.href = program.page.href;
            link.target = "_blank";
            link.textContent = program.page.text;
            this.#about.append(" ", link, ".");
        }

        this.#tape.replaceChildren(
            ...program.tapes.map(({ name }) => new Option(name)),
        );
        this.#tape.parentElement!.hidden = program.tapes.length === 1;
        this.#show(program.tapes[0]);

        this.#listSteps();
        this.#run.follow(program.steps);
        this.#watched.watch(program.watch);
        this.#rows = program.watch.map((cell) => new WatchRow(cell, this.#watched));
        this.#watch.tBodies[0].replaceChildren(...this.#rows.map(({ row }) => row));

        for (const tape of program.tapes) {
            const response = await fetch(`programs/${tape.file}`);

            if (this.#program !== program) {
                return; // The visitor has chosen another one by now.
            }
            if (response.ok) {
                this.#text.set(tape, await response.text());
            } else {
                this.#result.textContent = `Cannot open ${tape.file}.`;
            }
        }
        this.#show(this.#shown);
    }

    #show(tape: Tape): void {
        this.#shown = tape;
        this.#source.value = this.#text.get(tape) ?? "";
        this.#source.scrollTop = 0;
        this.#unit.value = tape.unit;
    }

    #listSteps(): void {
        const { tapes, settings, steps } = this.#program;
        const load = document.createElement("button");
        load.type = "button";
        load.textContent = tapes.length === 1 ? "Load" : "Load both";
        load.addEventListener("click", () => this.#loadAll());

        const isSet =
            ({ name, value }: Setting) =>
            () =>
                this.#panel.position(name) === value;

        this.#setup = [
            {
                text: "Press CONTROL CLEAR, then MEMORY CLEAR.",
                isDone: () => this.#run.isClear,
            },
            {
                text: `Load ${tapes.map(({ name, unit }) => `${name} onto ${unit}`).join(" and ")}. `,
                isDone: () => this.#run.isLoaded,
            },
            ...settings.map((setting) => ({
                text: `Turn ${setting.name} to ${setting.value}.`,
                isDone: isSet(setting),
            })),
            {
                text: "Flip the toggle switch from HALT to RUN.",
                isDone: isSet(RUN),
            },
        ];
        this.#lines = [...this.#setup, ...steps].map(({ text }) => {
            const line = document.createElement("li");
            line.textContent = text;
            return line;
        });
        this.#lines[1].append(load);
        this.#steps.replaceChildren(this.#fold, ...this.#lines);
    }

    /** Do everything that comes before the first START. */
    #setUp(): void {
        const { manual, teletype } = this.#seac;

        this.#panel.resetSwitches(); // With RUN-HALT on HALT, CONTROL CLEAR halts SEAC.
        manual.clearControl();
        manual.clearMemory();
        this.#finishPrinting();
        teletype.reset();

        this.#run.follow(this.#program.steps);
        this.#watched.watch(this.#program.watch);

        if (this.#loadAll()) {
            for (const { name, value } of [...this.#program.settings, RUN]) {
                this.#panel.turn(name, value);
            }
        }
    }

    /** Load every tape of the program, and take any other tape off. */
    #loadAll(): boolean {
        const { tapes } = this.#program;
        const words = new Map<Tape, Word[]>();

        for (const tape of tapes) {
            const read = this.#read(tape);
            if (read === undefined) {
                return false;
            }
            words.set(tape, read);
        }
        this.#put([], "IN", undefined);
        this.#put([], "TEL", undefined);
        for (const [tape, read] of words) {
            this.#put(read, tape.unit, tape);
        }
        this.#result.textContent = "";
        return true;
    }

    /** Load only the tape in the box, onto the unit the visitor chooses. */
    #loadShown(): void {
        const words = this.#read(this.#shown);

        if (words !== undefined) {
            const unit = this.#unit.value as LoadUnit;
            const isUsual = unit === this.#shown.unit;

            this.#put(words, unit, isUsual ? this.#shown : undefined);
            this.#result.textContent = `${words.length} ${words.length === 1 ? "word is" : "words are"} ready on ${unit}.`;

            if (!isUsual && this.#seac.selection.inputUnit !== unit) {
                this.#result.textContent += ` SEAC reads ${unit} if an instruction names it, or if INPUT UNIT is on ${unit}.`;
            }
        }
    }

    /** Turn what is written on a tape into words, or say what is wrong with it. */
    #read(tape: Tape): Word[] | undefined {
        const text = this.#text.get(tape);
        if (text === undefined) {
            this.#result.textContent = `${tape.file} is not open yet. Try again.`;
            return undefined;
        }
        try {
            return assemble(text).map(({ word }) => word);
        } catch (error) {
            this.#result.textContent = (error as Error).message;
            return undefined;
        }
    }

    #put(words: readonly Word[], unit: LoadUnit, tape: Tape | undefined): void {
        this.#seac.devices.get(unit).load(words);
        this.#loaded.set(unit, { tape, words: words.length });
    }

    /** All the program's tapes are loaded, and SEAC has not begun to read them. */
    #tapesReady(): boolean {
        return this.#program.tapes.every((tape) => {
            const loaded = this.#loaded.get(tape.unit);

            return (
                loaded?.tape === tape &&
                loaded.words === this.#seac.devices.get(tape.unit).wordsWaiting
            );
        });
    }
}

/** A watched cell: its number, what it is, and what is in it. */
class WatchRow {
    readonly row = document.createElement("tr");

    #cell: WatchedCell;
    #watched: WatchedCells;
    #value = document.createElement("span");

    /** For a secret: the button that uncovers it, and which value it has uncovered. */
    #uncover = document.createElement("button");
    #uncovered: number = 0;

    constructor(cell: WatchedCell, watched: WatchedCells) {
        this.#cell = cell;
        this.#watched = watched;

        const number = document.createElement("code");
        number.textContent = cell.cell.toString(16).toUpperCase().padStart(3, "0");

        this.row.insertCell().append(number);
        this.row.insertCell().textContent = cell.name;
        this.row.insertCell().append(this.#value);

        if (cell.kind === "secret") {
            this.#uncover.type = "button";
            this.#uncover.textContent = "Show the next one";
            this.#uncover.addEventListener("click", () => {
                this.#uncovered = this.#watched.look(cell.cell).changes;
            });
            this.row.cells[2].append(" ", this.#uncover);
        }
        this.refresh();
    }

    refresh(): void {
        const { cell, kind } = this.#cell;
        const { now, before, changes } = this.#watched.look(cell);

        this.row.hidden = now === undefined;
        if (now === undefined) {
            return;
        }
        if (kind !== "secret") {
            setText(this.#value, this.#describe(now));
            return;
        }
        const isCovered = changes !== this.#uncovered;
        this.#uncover.hidden = !isCovered;

        const last = before === undefined ? "" : `Last time ${this.#describe(before)}.`;
        const next = isCovered ? "" : `Next ${this.#describe(now)}.`;
        setText(this.#value, `${last} ${next}`.trim());
    }

    #describe(word: Word): string {
        const { kind, meanings } = this.#cell;
        const meaning = meanings?.[Number(word.value)];

        return (
            meaning ??
            (kind === "count"
                ? String(word.value)
                : word.hex + (word.negative ? "-" : ""))
        );
    }
}
