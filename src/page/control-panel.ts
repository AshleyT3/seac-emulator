/**
 * SEAC's control panel, laid out as it was in the mid-1950s.
 *
 * Sources: photographs of the console from 1954 and later; NBS Technical Memorandum 1
 * (1951); and the 2008 eSEAC applet, where the pictures of the knobs, buttons, toggle and
 * lamps come from.
 */

import type { UnitSwitch } from "../selection-circuits.ts";
import { Operation } from "../instruction.ts";
import type { Seac } from "../seac.ts";
import {
    addButton,
    Knob,
    Lamp,
    type Explain,
    type Position,
    type Switch,
    Toggle,
} from "./controls.ts";
import { draw, drawLabel } from "./svg.ts";

// The columns and rows that most things line up on.
const COLUMN = [72, 202, 324, 446, 568, 690, 812, 934];
const TOP_LAMPS = 50;
const UPPER_KNOBS = 175;
const MIDDLE = 268;
const LOWER_KNOBS = 385;
const BOTTOM = 506;

const LATER = "It is for three-address mode, which is not built yet.";

const NOT_CONNECTED = "Nothing is connected to it.";

const UNIT_POSITIONS: readonly Position<UnitSwitch>[] = [
    { value: "OFF", angle: -30, about: "No unit. SEAC waits if it needs one." },
    {
        value: "TEL",
        angle: 0,
        about: "The teletype: keyboard, paper tape and printer.",
    },
    { value: "IN", angle: 30, about: "The magnetic wire unit for loading programs." },
    { value: "OUT", angle: 60, about: NOT_CONNECTED },
    { value: "PP1", angle: 90, about: NOT_CONNECTED },
    { value: "PP2", angle: 120, about: NOT_CONNECTED },
    { value: "PP3", angle: 150, about: NOT_CONNECTED },
    { value: "PP4", angle: 180, about: NOT_CONNECTED },
    { value: "H", angle: 210, about: NOT_CONNECTED },
    { value: "I", angle: 240, about: NOT_CONNECTED },
    { value: "J", angle: 270, about: NOT_CONNECTED },
];

export class ControlPanel {
    #seac: Seac;
    #panel: SVGElement;
    #explain: Explain;
    #lamps: { lamp: Lamp; isLit: () => boolean }[] = [];
    #switches: Map<string, Switch> = new Map();

    /** Where each switch was when the page opened. */
    #start: Map<string, string> = new Map();

    constructor(panel: SVGElement, seac: Seac, explain: Explain) {
        this.#seac = seac;
        this.#panel = panel;
        this.#explain = explain;

        this.#addTopLamps();
        this.#addUpperKnobs();
        this.#addMiddleRow();
        this.#addLowerKnobs();
        this.#addClearButtons();
        this.#addBottomRow();
        this.#addName();
        this.refresh();

        for (const [name, { value }] of this.#switches) {
            this.#start.set(name, value);
        }
    }

    /** Where a switch is now, such as "NORMAL" for "HALT PHASE". */
    position(name: string): string {
        return this.#find(name).value;
    }

    turn(name: string, value: string): void {
        this.#find(name).turnTo(value);
    }

    /** Put every switch back where it was when the page opened. */
    resetSwitches(): void {
        for (const [name, value] of this.#start) {
            this.turn(name, value);
        }
    }

    /** Light the lamps that should be lit now. */
    refresh(): void {
        for (const { lamp, isLit } of this.#lamps) {
            lamp.lit = isLit();
        }
    }

    #addTopLamps(): void {
        const { bus, control, manual } = this.#seac;
        const y = TOP_LAMPS;

        this.#addLamp(["GAMMA NEXT"], COLUMN[0], y, {
            about: "After a comparison, lit if SEAC will go to gamma next, not delta.",
            isLit: () => bus.gammaNext,
        });
        this.#addLamp(["ZERO OFF"], COLUMN[1], y, {
            about: "When it is off, the next instruction will come from cell 000.",
            isLit: () => control.addressSelector.nextCell !== 0,
        });
        this.#addLamp(["INPUT"], COLUMN[2], y, {
            about: "Lit when SEAC is waiting for input.",
            isLit: () => bus.waiting && bus.instruction.operation === Operation.Input,
        });
        this.#addLamp(["NEGATIVE", "INSTRUCTION"], COLUMN[3], y, {
            about: "Lit when SEAC has halted and its instruction is negative.",
            isLit: () => !manual.running && bus.instruction.negative,
        });
        this.#addLamp(["NO 1"], COLUMN[5], y, {
            about: `Shows that address counter 1 is in use. ${LATER}`,
            isLit: () => false,
        });
    }

    #addUpperKnobs(): void {
        const { manual, selection } = this.#seac;
        const y = UPPER_KNOBS;

        this.#addKnob(
            ["INSTRUCTION"],
            COLUMN[0],
            y,
            manual.instruction,
            [
                {
                    value: "NORMAL",
                    angle: 0,
                    about: "START gets the next instruction of the program.",
                },
                {
                    value: "INSERT",
                    angle: 30,
                    about: "START reads one word into cell 000 and halts. To perform that word, go back to NORMAL and press START.",
                },
                {
                    value: "HOLD",
                    angle: 60,
                    about: "START performs the same instruction again and halts.",
                },
                {
                    value: "CLEAR",
                    angle: 90,
                    about: "START reads eight words into cells 000 to 007 and halts.",
                },
            ],
            (value) => (manual.instruction = value),
        );

        this.#addKnob(
            ["ADDRESS"],
            COLUMN[1],
            y,
            manual.address,
            [
                {
                    value: "RESET",
                    angle: -30,
                    about: "Not used in 1951. SEAC halts after each instruction.",
                },
                {
                    value: "NORMAL",
                    angle: 0,
                    about: "The program decides which cell comes next.",
                },
                {
                    value: "ZERO",
                    angle: 30,
                    about: "START performs the instruction in cell 000 and halts.",
                },
            ],
            (value) => (manual.address = value),
        );

        this.#addKnob(
            ["INPUT UNIT"],
            COLUMN[2],
            y,
            selection.inputUnit,
            UNIT_POSITIONS,
            (value) => (selection.inputUnit = value),
        );

        this.#addKnob(
            ["HALT PHASE"],
            COLUMN[3],
            y,
            manual.haltPhase,
            [
                { value: "NONE", angle: -30, about: "Instructions never halt SEAC." },
                {
                    value: "NORMAL",
                    angle: 0,
                    about: "SEAC halts after a negative output instruction.",
                },
                {
                    value: "BREAKPOINT",
                    angle: 30,
                    about: "SEAC halts after any negative instruction.",
                },
                {
                    value: "SINGLE",
                    angle: 60,
                    about: "SEAC halts after every phase. Press START for each one.",
                },
            ],
            (value) => (manual.haltPhase = value),
        );

        const check =
            "SEAC checked each word for an odd number of 1s, to catch memory errors. This memory makes none.";
        this.#addKnob(
            ["ODD-EVEN", "CHECK"],
            COLUMN[4],
            y,
            "ON",
            [
                { value: "ON", angle: 0, about: check },
                { value: "OFF", angle: 30, about: check },
            ],
            () => {},
        );

        this.#addKnob(
            ["SELECTOR"],
            COLUMN[5],
            y,
            "NORMAL",
            [
                { value: "0", angle: -30, about: LATER },
                { value: "NORMAL", angle: 0, about: LATER },
                { value: "1", angle: 30, about: LATER },
            ],
            () => {},
        );

        this.#addKnob(
            ["STEPPER"],
            COLUMN[6],
            y,
            "NORMAL",
            [
                { value: "SUBTRACT", angle: -30, about: LATER },
                { value: "NORMAL", angle: 0, about: LATER },
                { value: "ADD", angle: 30, about: LATER },
            ],
            () => {},
        );

        this.#addKnob(
            ["HOLD"],
            COLUMN[7],
            y,
            "NORMAL",
            [
                { value: "NORMAL", angle: 0, about: LATER },
                { value: "HOLD", angle: 30, about: LATER },
            ],
            () => {},
        );
    }

    #addMiddleRow(): void {
        const { bus, automonitor } = this.#seac;
        const y = MIDDLE;

        this.#addLamp(["GAMMA", "COUNTER"], 45, y, {
            about: "With AUTOMONITOR on, lit after SEAC prints what is in gamma.",
            isLit: () =>
                automonitor.lastStep === "COUNTERS" || automonitor.lastStep === "GAMMA",
        });
        this.#addLamp(["INSTRUCTION", "COUNTER"], 125, y, {
            about: "With AUTOMONITOR on, lit after SEAC prints an instruction, until it has performed it.",
            isLit: () =>
                automonitor.lastStep === "COUNTERS" ||
                automonitor.lastStep === "INSTRUCTION",
        });

        this.#addLamp([], COLUMN[2], y, {
            name: "IN-OUT READY",
            about: "Lit when SEAC is waiting for input or output.",
            isLit: () => bus.waiting,
        });
        drawLabel(this.#panel, ["IN-OUT"], COLUMN[2] - 42, y + 4);
        drawLabel(this.#panel, ["READY"], COLUMN[2] + 40, y + 4);

        for (const [number, x] of [COLUMN[5], COLUMN[6]].entries()) {
            this.#addButton(`COUNTER CLEAR ${number}`, x, y, LATER, () => {});
            drawLabel(this.#panel, [String(number)], x, y + 28);
        }
        const between = (COLUMN[5] + COLUMN[6]) / 2;
        drawLabel(this.#panel, ["COUNTER", "CLEAR"], between, y + 10);
    }

    #addLowerKnobs(): void {
        const { automonitor, bus, manual, selection } = this.#seac;
        const y = LOWER_KNOBS;

        this.#addKnob(
            ["AUTOMONITOR"],
            COLUMN[0],
            y,
            automonitor.switch,
            [
                { value: "NORMAL", angle: 0, about: "The automonitor is off." },
                {
                    value: "BREAKPOINT",
                    label: ["BREAK-", "POINT"],
                    angle: 30,
                    about: "SEAC prints three words for each instruction: which cells it and the one before it came from, the instruction, and what is in gamma afterward. Set COLUMNS to 3.",
                },
                {
                    value: "ALL",
                    angle: 60,
                    about: "Like BREAKPOINT, but START first prints what is already in gamma.",
                },
            ],
            (value) => (automonitor.switch = value),
        );

        this.#addKnob(
            ["PRINT OUT"],
            COLUMN[1],
            y,
            manual.printOut,
            [
                {
                    value: "GAMMA",
                    angle: -30,
                    about: "START prints what is in the last instruction's gamma cell.",
                },
                { value: "NORMAL", angle: 0, about: "START runs the program." },
                {
                    value: "INSTRUCTION",
                    label: ["INSTRU-", "CTION"],
                    angle: 30,
                    about: "START prints the last instruction.",
                },
                {
                    value: "COUNTERS",
                    label: ["COUN-", "TERS"],
                    angle: 60,
                    about: "START prints which cells the last two instructions came from.",
                },
            ],
            (value) => (manual.printOut = value),
        );

        this.#addKnob(
            ["OUTPUT UNIT"],
            COLUMN[2],
            y,
            selection.outputUnit,
            UNIT_POSITIONS,
            (value) => (selection.outputUnit = value),
        );

        const columns = "That is how many words the teletype prints on a line.";
        this.#addKnob(
            ["COLUMNS"],
            COLUMN[3],
            y,
            "1",
            [
                { value: "1", angle: 0, about: columns },
                { value: "2", angle: 30, about: columns },
                { value: "3", angle: 60, about: columns },
                { value: "4", angle: 90, about: columns },
            ],
            (value) => (this.#seac.teletype.columns = Number(value)),
        );

        this.#addKnob(
            ["WORD-BLOCK"],
            COLUMN[4],
            y,
            bus.wordBlock,
            [
                {
                    value: "NORMAL",
                    angle: 0,
                    about: "The instruction decides whether to move one word or eight.",
                },
                {
                    value: "SINGLE",
                    angle: 30,
                    about: "Input and output move only one word.",
                },
                {
                    value: "EIGHT",
                    angle: 60,
                    about: "With PRINT OUT on GAMMA, START prints eight words.",
                },
            ],
            (value) => (bus.wordBlock = value),
        );

        this.#addKnob(
            ["MEMORY"],
            COLUMN[7],
            y,
            bus.memorySwitch,
            [
                { value: "NORMAL", angle: 0, about: "SEAC uses both memories." },
                {
                    value: "ACOUSTIC",
                    angle: 30,
                    about: "SEAC uses only the mercury memory. Cell 200 means 000, and so on.",
                },
                {
                    value: "ELECTROSTATIC",
                    label: ["ELECTRO-", "STATIC"],
                    angle: 60,
                    about: "SEAC uses only the cathode-ray tube memory. Cell 000 means 200, and so on.",
                },
            ],
            (value) => (bus.memorySwitch = value),
        );
    }

    #addClearButtons(): void {
        const { manual } = this.#seac;
        const y = LOWER_KNOBS - 25;

        this.#addButton(
            "CONTROL CLEAR",
            COLUMN[5],
            y,
            "The next instruction will come from cell 000. Press it before loading a program.",
            () => manual.clearControl(),
        );
        drawLabel(this.#panel, ["CONTROL"], COLUMN[5], y - 22);
        drawLabel(this.#panel, ["CLEAR"], COLUMN[5], y + 28);

        this.#addButton(
            "MEMORY CLEAR",
            COLUMN[6],
            y,
            "Every cell becomes zero. Press it before loading a program.",
            () => manual.clearMemory(),
        );
        drawLabel(this.#panel, ["MEMORY"], COLUMN[6], y - 22);
        drawLabel(this.#panel, ["CLEAR"], COLUMN[6], y + 28);
    }

    #addBottomRow(): void {
        const { manual } = this.#seac;
        const y = BOTTOM;

        this.#addButton(
            "START",
            COLUMN[0],
            y,
            "SEAC starts. If RUN-HALT is on HALT, it performs one instruction.",
            () => manual.start(),
        );
        drawLabel(this.#panel, ["START"], COLUMN[0], y - 24, "title");

        this.#addLamp([], COLUMN[1], y - 18, {
            name: "HALT",
            about: "Lit when SEAC is halted.",
            isLit: () => !manual.running,
        });
        this.#addLamp([], COLUMN[1], y + 18, {
            name: "RUN",
            about: "Lit when SEAC is running.",
            isLit: () => manual.running,
        });

        const runHalt = new Toggle(this.#panel, {
            name: "RUN-HALT",
            x: COLUMN[2],
            y,
            up: "HALT",
            down: "RUN",
            explain: this.#explain,
            about: (value) =>
                value === "RUN"
                    ? "After START, SEAC keeps going."
                    : "SEAC halts after each instruction.",
            onFlip: (value) => (manual.runHalt = value === "RUN" ? "RUN" : "HALT"),
        });
        this.#switches.set("RUN-HALT", runHalt);

        this.#addLamp(["CHECK HALT"], COLUMN[5], y - 30, {
            about: "Lit when SEAC halts on a memory error. This memory makes none.",
            isLit: () => false,
        });
        this.#addButton(
            "CHECK HALT CLEAR",
            COLUMN[5],
            y + 8,
            "For going on after a memory error. This memory makes none.",
            () => {},
        );
        drawLabel(this.#panel, ["CHECK HALT", "CLEAR"], COLUMN[5], y + 46);

        this.#addLamp([], COLUMN[6], y - 30, {
            name: "Unlabeled",
            about: "Photographs show a lamp here. We have not found out what it meant.",
            isLit: () => false,
        });
        this.#addButton(
            "PRINTER RESET",
            COLUMN[6],
            y + 8,
            "The teletype starts a new line.",
            () => this.#seac.teletype.reset(),
        );
        drawLabel(this.#panel, ["PRINTER", "RESET"], COLUMN[6], y + 46);

        this.#addButton(
            "IN-OUT HALT",
            COLUMN[7],
            y + 8,
            "SEAC gives up on an input or output that cannot finish. First turn INSTRUCTION off NORMAL.",
            () => manual.haltInputOutput(),
        );
        drawLabel(this.#panel, ["IN-OUT", "HALT"], COLUMN[7], y + 46);
    }

    #addName(): void {
        const x = (COLUMN[2] + COLUMN[5]) / 2;
        const y = BOTTOM;

        drawLabel(this.#panel, ["SEAC"], x, y - 14, "name");
        drawLabel(this.#panel, ["NATIONAL BUREAU OF STANDARDS"], x, y + 6, "subname");
        draw(this.#panel, "line", {
            x1: x - 125,
            y1: y + 12,
            x2: x + 125,
            y2: y + 12,
            class: "tick",
        });
        drawLabel(this.#panel, ["EASTERN AUTOMATIC COMPUTER"], x, y + 27, "subname");
    }

    #addKnob<Value extends string>(
        title: string[],
        x: number,
        y: number,
        start: NoInfer<Value>,
        positions: readonly Position<Value>[],
        onTurn: (value: Value) => void,
    ): void {
        const explain = this.#explain;
        const knob = new Knob<Value>(this.#panel, {
            title,
            x,
            y,
            positions,
            start,
            explain,
            onTurn,
        });
        this.#switches.set(title.join(" "), knob);
    }

    #find(name: string): Switch {
        const found = this.#switches.get(name);
        if (found === undefined) {
            throw new Error(`The panel has no switch named ${name}`);
        }
        return found;
    }

    #addButton(
        name: string,
        x: number,
        y: number,
        about: string,
        onPress: () => void,
    ): void {
        addButton(this.#panel, { name, x, y, about, explain: this.#explain, onPress });
    }

    #addLamp(
        label: string[],
        x: number,
        y: number,
        options: { name?: string; about: string; isLit: () => boolean },
    ): void {
        const name = options.name ?? label.join(" ");

        drawLabel(this.#panel, label, x, y - 18);
        this.#lamps.push({
            lamp: new Lamp(this.#panel, x, y, name, options.about, this.#explain),
            isLit: options.isLit,
        });
    }
}
