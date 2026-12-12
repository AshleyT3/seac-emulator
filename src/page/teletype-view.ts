/** The teletype on the page: its paper, its keyboard, and a choice of letters. */

import type { Teletype } from "../teletype.ts";

/** Showing more lines than this would slow the page down. */
const LINES_SHOWN = 2000;

export class TeletypeView {
    #teletype: Teletype;
    #paper: HTMLElement;
    #shown: string = "";

    constructor(section: HTMLElement, teletype: Teletype) {
        const form = section.querySelector("form")!;
        const keyboard = section.querySelector<HTMLInputElement>("[name=word]")!;
        const letters = section.querySelector<HTMLInputElement>("[name=letters]")!;
        const problem = section.querySelector<HTMLElement>(".problem")!;

        this.#teletype = teletype;
        this.#paper = section.querySelector<HTMLElement>(".paper")!;

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            try {
                teletype.type(keyboard.value);
                keyboard.value = "";
                problem.textContent = "";
            } catch {
                problem.textContent =
                    "Type up to 11 digits, 0 to 9 and A to F. For a negative number, end with a minus sign.";
            }
        });

        letters.addEventListener("change", () => {
            teletype.printLetters = letters.checked;
        });

        section.querySelector(".tear")!.addEventListener("click", () => {
            teletype.paper.length = 0;
            teletype.reset();
        });
    }

    refresh(): void {
        const { paper } = this.#teletype;
        const state = `${paper.length} ${paper.at(-1)}`;

        if (state !== this.#shown) {
            this.#shown = state;
            this.#paper.textContent = paper.slice(-LINES_SHOWN).join("\n");
            this.#paper.scrollTop = this.#paper.scrollHeight;
        }
    }
}
