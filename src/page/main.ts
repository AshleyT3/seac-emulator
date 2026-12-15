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
const library = new Library(find("#library"), seac, panel, () => teletype.finish());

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
    if (seac.manual.running && clock.speed === "step") {
        return "SEAC is standing still until your next step.";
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

const stepPhase = find<HTMLButtonElement>("#step-phase");
const stepInstruction = find<HTMLButtonElement>("#step-instruction");

/** A step button also chooses "One step at a time". */
function onStep(step: () => void): void {
    find<HTMLInputElement>("[name=speed][value=step]").checked = true;
    step();
}
stepPhase.addEventListener("click", () => onStep(() => clock.stepPhase()));
stepInstruction.addEventListener("click", () => onStep(() => clock.stepInstruction()));

for (const choice of document.querySelectorAll<HTMLInputElement>("[name=speed]")) {
    choice.addEventListener("change", () => {
        clock.speed = choice.value as Speed;
    });
}

// The Brightness slider dims the panel and the paper, for anyone who likes a darker page.
const brightness = find<HTMLInputElement>("[name=brightness]");
const setBrightness = (): void => {
    document.documentElement.style.setProperty(
        "--brightness",
        String(Number(brightness.value) / 100),
    );
};
brightness.addEventListener("input", setBrightness);
setBrightness(); // A browser may have kept the slider where it was before a reload.

/** While SEAC runs, show its memory this often. Any faster would only be a blur. */
const MILLISECONDS_BETWEEN_VIEWS = 200;

let lastView = -Infinity;

function showMemory(now: number): void {
    const isMoving = seac.manual.running && !seac.bus.waiting && clock.speed !== "step";

    if (!isMoving || now - lastView >= MILLISECONDS_BETWEEN_VIEWS) {
        lastView = now;
        program.refresh();
        memory.refresh();
    }
}

function drawFrame(now: number): void {
    clock.tick(now);
    panel.refresh();
    stepPhase.disabled = stepInstruction.disabled = teletype.busy;
    teletype.refresh(now);
    teletype.askFor(isWaitingForKeyboard() ? seac.inputOutput.wordWanted : undefined);
    showMemory(now);
    library.refresh();

    const text = describeStatus();
    if (status.textContent !== text) {
        status.textContent = text;
    }
    requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);
