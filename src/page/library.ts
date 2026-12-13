/** The program library: choose a program, read it, change it, and load it. */

import { assemble } from "../assembler.ts";
import type { SelectionCircuits } from "../selection-circuits.ts";

type LoadUnit = "IN" | "TEL";

interface Program {
    title: string;
    file: string;
    unit: LoadUnit;
}

const PROGRAMS: readonly Program[] = [
    { title: "Triangular Numbers", file: "triangular-numbers.txt", unit: "IN" },
    {
        title: "Decimal to binary and back (Frances R. Froberger, 1952)",
        file: "decimal-and-binary.txt",
        unit: "IN",
    },
    {
        title: "Square root (J. H. Levin and Lambert S. Joel, 1952-1953)",
        file: "square-root.txt",
        unit: "IN",
    },
    {
        title: "Coin toss game (Russell Kirsch, 1956)",
        file: "kirsch-ai.txt",
        unit: "IN",
    },
];

export class Library {
    #source: HTMLTextAreaElement;
    #unit: HTMLSelectElement;
    #result: HTMLElement;

    constructor(section: HTMLElement, selection: SelectionCircuits) {
        const choice = section.querySelector<HTMLSelectElement>("[name=program]")!;
        const load = section.querySelector<HTMLButtonElement>(".load")!;

        this.#source = section.querySelector("textarea")!;
        this.#unit = section.querySelector<HTMLSelectElement>("[name=unit]")!;
        this.#result = section.querySelector<HTMLElement>(".result")!;

        for (const { title } of PROGRAMS) {
            choice.add(new Option(title));
        }
        choice.addEventListener("change", () => {
            void this.#open(PROGRAMS[choice.selectedIndex]);
        });
        load.addEventListener("click", () => this.#load(selection));

        void this.#open(PROGRAMS[0]);
    }

    async #open({ file, unit }: Program): Promise<void> {
        const response = await fetch(`programs/${file}`);

        this.#source.value = response.ok ? await response.text() : "";
        this.#source.scrollTop = 0;
        this.#unit.value = unit;
        this.#result.textContent = response.ok ? "" : `Cannot open ${file}.`;
    }

    #load(selection: SelectionCircuits): void {
        try {
            const words = assemble(this.#source.value).map(({ word }) => word);
            const unit = this.#unit.value as LoadUnit;

            if (unit === "TEL") {
                selection.teletype.loadTape(words);
            } else {
                selection.drive(unit).load(words);
            }

            const ready =
                words.length === 1
                    ? "1 word is ready"
                    : `${words.length} words are ready`;
            const reminder =
                selection.inputUnit === unit ? "" : ` Turn INPUT UNIT to ${unit}.`;
            this.#result.textContent = `${ready} on ${unit}.${reminder}`;
        } catch (error) {
            this.#result.textContent = (error as Error).message;
        }
    }
}
