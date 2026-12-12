/** Shows what SEAC is doing: the phase, the instruction, and words moving on the bus. */

import type { BusEvent } from "../bus.ts";
import { cellName, describe } from "../describe.ts";
import type { Seac } from "../seac.ts";

type Transfer = Extract<BusEvent, { kind: "transfer" }>;

const TRANSFERS_SHOWN = 4;

/** A place a word moves from or to. For a memory, say which cell. */
function place(name: string, cell: number): string {
    return name.endsWith("memory") ? `${name} ${cellName(cell)}` : name;
}

export class Activity {
    #seac: Seac;
    #phases: HTMLElement[];
    #cell: HTMLElement;
    #word: HTMLElement;
    #meaning: HTMLElement;
    #transferList: HTMLElement;

    #transfers: Transfer[] = [];
    #lastPhase: number = 0;

    constructor(section: HTMLElement, seac: Seac) {
        this.#seac = seac;
        this.#phases = [...section.querySelectorAll<HTMLElement>(".phases li")];
        this.#cell = section.querySelector<HTMLElement>(".cell")!;
        this.#word = section.querySelector<HTMLElement>(".word")!;
        this.#meaning = section.querySelector<HTMLElement>(".meaning")!;
        this.#transferList = section.querySelector<HTMLElement>(".transfers")!;

        seac.bus.watch((event) => {
            if (event.kind === "phase") {
                this.#lastPhase = event.phase;
            }
            if (event.kind === "transfer") {
                this.#transfers.push(event);
                if (this.#transfers.length > TRANSFERS_SHOWN) {
                    this.#transfers.shift();
                }
            }
        });
    }

    refresh(): void {
        const { bus, control } = this.#seac;
        const phaseNow = bus.waiting ? 4 : this.#lastPhase;

        this.#phases.forEach((item, index) => {
            item.classList.toggle("now", index + 1 === phaseNow);
        });
        this.#cell.textContent = cellName(control.cell);
        this.#word.textContent = bus.instruction.word.toString();
        this.#meaning.textContent = describe(bus.instruction);
        this.#transferList.replaceChildren(
            ...this.#transfers.map(({ from, to, cell, word }) => {
                const item = document.createElement("li");
                item.textContent = `${word} ${place(from, cell)} → ${place(to, cell)}`;
                return item;
            }),
        );
    }
}
