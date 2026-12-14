/** The teletype on the page: its paper, its keyboard, and its settings. */

import type { Teletype } from "../teletype.ts";
import { TeletypeSound } from "./teletype-sound.ts";
import { Typist } from "./typist.ts";

/** Showing more lines than this would slow the page down. */
const LINES_SHOWN = 2000;
const CHARACTERS_SHOWN = LINES_SHOWN * 60;

export class TeletypeView {
    #typist: Typist;
    #paper: HTMLElement;
    #request: HTMLElement;
    #shown: string = "";

    constructor(section: HTMLElement, teletype: Teletype) {
        const form = section.querySelector("form")!;
        const keyboard = section.querySelector<HTMLInputElement>("[name=word]")!;
        const letters = section.querySelector<HTMLInputElement>("[name=letters]")!;
        const problem = section.querySelector<HTMLElement>(".problem")!;
        const typing = section.querySelector<HTMLSelectElement>("[name=typing]")!;
        const volume = section.querySelector<HTMLInputElement>("[name=volume]")!;
        const sound = new TeletypeSound();

        this.#typist = new Typist(teletype.paper, sound);
        this.#paper = section.querySelector<HTMLElement>(".paper")!;
        this.#request = section.querySelector<HTMLElement>(".request")!;

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            try {
                const wasBusy = this.#typist.busy;
                teletype.type(keyboard.value);

                // The visitor has typed this already.
                if (!wasBusy) {
                    this.#typist.finish();
                }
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

        typing.addEventListener("change", () => {
            this.#typist.instant = typing.value === "instant";
        });

        // Hearing is not even: squaring makes the quiet end of the slider useful.
        const setVolume = (): void => {
            sound.volume = (Number(volume.value) / 100) ** 2;
        };
        volume.addEventListener("input", setVolume);
        setVolume();

        // Keep the newest line in sight when the paper gets shorter.
        new ResizeObserver(() => this.#showEnd()).observe(this.#paper);

        section.querySelector(".tear")!.addEventListener("click", () => {
            teletype.paper.length = 0;
            teletype.reset();
            this.#typist.startOver();
        });
    }

    /** True while it is typing. SEAC waits for it. */
    get busy(): boolean {
        return this.#typist.busy;
    }

    /** Type everything that is left, all at once. */
    finish(): void {
        this.#typist.finish();
    }

    /** Beside the keyboard, say which word SEAC is waiting for, if it is. */
    askFor(word: { number: number; of: number } | undefined): void {
        let text = "";

        // Let it finish printing first.
        if (word !== undefined && !this.busy) {
            const which =
                word.of === 1 ? "a word" : `word ${word.number} of ${word.of}`;
            text = `SEAC is waiting for ${which}.`;
        }
        if (this.#request.textContent !== text) {
            this.#request.textContent = text;
        }
    }

    refresh(now: number): void {
        this.#typist.tick(now);
        const { typed } = this.#typist;

        if (typed !== this.#shown) {
            this.#shown = typed;
            this.#paper.textContent = typed
                .slice(-CHARACTERS_SHOWN)
                .split("\n")
                .slice(-LINES_SHOWN)
                .join("\n");
            this.#showEnd();
        }
    }

    #showEnd(): void {
        this.#paper.scrollTop = this.#paper.scrollHeight;
    }
}
