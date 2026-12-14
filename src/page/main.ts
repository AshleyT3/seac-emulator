/** Puts the page together. */

import { Operation } from "../instruction.ts";
import { Seac } from "../seac.ts";
import { Activity } from "./activity.ts";
import { Clock, type Speed } from "./clock.ts";
import { ControlPanel } from "./control-panel.ts";
import { Library } from "./library.ts";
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
const activity = new Activity(find("#activity"), seac);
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

function describeWait(): string {
    const { bus, selection } = seac;
    const { operation, unitNumber } = bus.instruction;

    if (operation !== Operation.Input) {
        return "SEAC is waiting to print, but OUTPUT UNIT is OFF.";
    }
    if (unitNumber === 3 || (unitNumber === 0 && selection.inputUnit === "TEL")) {
        return "SEAC is waiting for a word. Type one on the teletype keyboard.";
    }
    return "SEAC is waiting for input. Load a program, or check INPUT UNIT.";
}

for (const choice of document.querySelectorAll<HTMLInputElement>("[name=speed]")) {
    choice.addEventListener("change", () => {
        clock.speed = choice.value as Speed;
    });
}

function drawFrame(now: number): void {
    clock.tick(now);
    panel.refresh();
    teletype.refresh(now);
    activity.refresh();

    const text = describeStatus();
    if (status.textContent !== text) {
        status.textContent = text;
    }
    requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);
