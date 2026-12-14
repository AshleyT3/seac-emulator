/** Puts the page together. */

import { Operation } from "../instruction.ts";
import { Seac } from "../seac.ts";
import { Clock, type Speed } from "./clock.ts";
import { ControlPanel } from "./control-panel.ts";
import { Library } from "./library.ts";
import { MemoryView } from "./memory-view.ts";
import { ProgramView } from "./program-view.ts";
import { TeletypeView } from "./teletype-view.ts";

const find = <T extends Element>(selector: string): T =>
    document.querySelector<T>(selector)!;

const seac = new Seac();

const about = find<HTMLElement>("#about");
const status = find<HTMLElement>("#status");

const panel = new ControlPanel(find<SVGElement>("#panel"), seac, (text) => {
    about.textContent = text;
});
const teletype = new TeletypeView(find("#teletype"), seac.teletype);
const clock = new Clock(seac, () => teletype.busy);
const program = new ProgramView(find("#program"), seac, () => teletype.busy);
const memory = new MemoryView(find("#memory"), seac);
new Library(find("#library"), seac);

let haltReason = "";
seac.bus.watch((event) => {
    if (event.kind === "halt") {
        haltReason = event.reason;
    }
});

function describeStatus(): string {
    if (teletype.busy && seac.manual.running) {
        return "SEAC is printing.";
    }
    if (seac.bus.waiting) {
        return describeWait();
    }
    if (seac.manual.running) {
        return "SEAC is running.";
    }
    return haltReason === "" ? "SEAC is ready." : `SEAC halted: ${haltReason}.`;
}

function isWaitingForKeyboard(): boolean {
    const { operation, unitNumber } = seac.bus.instruction;

    return (
        seac.bus.waiting &&
        operation === Operation.Input &&
        (unitNumber === 3 || (unitNumber === 0 && seac.selection.inputUnit === "TEL"))
    );
}

function describeWait(): string {
    if (seac.bus.instruction.operation !== Operation.Input) {
        return "SEAC is waiting to print, but OUTPUT UNIT is OFF.";
    }
    if (isWaitingForKeyboard()) {
        return "SEAC is waiting for a word. Type one on the teletype keyboard.";
    }
    return "SEAC is waiting for input. Load a program, or check INPUT UNIT.";
}

for (const choice of document.querySelectorAll<HTMLInputElement>("[name=speed]")) {
    choice.addEventListener("change", () => {
        clock.speed = choice.value as Speed;
    });
}

/** While SEAC runs, show its memory this often. Any faster would only be a blur. */
const MILLISECONDS_BETWEEN_VIEWS = 200;

let lastView = -Infinity;

function showMemory(now: number): void {
    const isMoving = seac.manual.running && !seac.bus.waiting;

    if (!isMoving || now - lastView >= MILLISECONDS_BETWEEN_VIEWS) {
        lastView = now;
        program.refresh();
        memory.refresh();
    }
}

function drawFrame(now: number): void {
    clock.tick(now);
    panel.refresh();
    teletype.refresh(now);
    teletype.askFor(isWaitingForKeyboard() ? seac.inputOutput.wordWanted : undefined);
    showMemory(now);

    const text = describeStatus();
    if (status.textContent !== text) {
        status.textContent = text;
    }
    requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);
