/**
 * Shows the words in memory as they are, eight on a line. It marks the cells that the
 * current instruction has read and written. Click a word to select it, or double-click to
 * change it.
 */

import { cellName } from "../describe.ts";
import type { Seac } from "../seac.ts";
import { TouchedCells } from "../touched-cells.ts";
import { Word } from "../word.ts";
import { setText } from "./set-text.ts";

const CELLS = 0x400;

/** A tank of the acoustic memory held eight words. */
const WORDS_ON_A_LINE = 8;

export class MemoryView {
    #seac: Seac;
    #touched: TouchedCells;

    #dump: HTMLElement;
    #follow: HTMLInputElement;
    #legend: HTMLElement;
    #editingNote: HTMLElement;

    /** The place on the page for each cell, and the word shown there. */
    #places: HTMLTableCellElement[] = [];
    #shown: (Word | undefined)[] = [];

    #selected: number | undefined;

    /** The cell the visitor is changing. */
    #editing: number | undefined;

    #scrolledTo: number = 0;

    constructor(section: HTMLElement, seac: Seac) {
        const form = section.querySelector("form")!;
        const goTo = section.querySelector<HTMLInputElement>("[name=cell]")!;

        this.#seac = seac;
        this.#touched = new TouchedCells(seac.bus);
        this.#dump = section.querySelector<HTMLElement>(".dump")!;
        this.#follow = section.querySelector<HTMLInputElement>("[name=follow]")!;
        this.#legend = section.querySelector<HTMLElement>(".legend")!;
        this.#editingNote = section.querySelector<HTMLElement>(".editing-note")!;
        this.#addLines(section.querySelector("tbody")!);

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            this.#goTo(parseInt(goTo.value, 16));
            goTo.value = "";
        });

        // If the visitor scrolls away to read something else, let them.
        this.#dump.addEventListener("scroll", () => {
            if (Math.abs(this.#dump.scrollTop - this.#scrolledTo) > 1) {
                this.#follow.checked = false;
            }
        });
    }

    refresh(): void {
        const { bus, control } = this.#seac;
        const isCleared = control.source === "nothing";

        this.#places.forEach((place, cell) => {
            const word = bus.peek(cell);
            const isWritten = !isCleared && this.#touched.written.has(cell);
            const isRead = !isCleared && this.#touched.read.has(cell);

            place.classList.toggle("written", isWritten);
            place.classList.toggle("read", isRead && !isWritten);

            if (word !== this.#shown[cell] && cell !== this.#editing) {
                this.#shown[cell] = word;
                place.classList.toggle("empty", word.digits === 0n);
                setText(place, word.toString());
            }
        });

        const { lastWritten } = this.#touched;
        if (
            this.#follow.checked &&
            this.#editing === undefined &&
            lastWritten !== undefined
        ) {
            this.#scrollTo(lastWritten);
        }
    }

    #addLines(body: HTMLTableSectionElement): void {
        for (let start = 0; start < CELLS; start += WORDS_ON_A_LINE) {
            const row = body.insertRow();
            const heading = document.createElement("th");
            heading.textContent = cellName(start);
            row.append(heading);

            for (let cell = start; cell < start + WORDS_ON_A_LINE; cell++) {
                const place = row.insertCell();

                place.title = `Cell ${cellName(cell)}. Double-click to change it.`;
                place.tabIndex = -1;
                place.addEventListener("click", () => this.#select(cell));
                place.addEventListener("dblclick", () => this.#edit(cell));
                place.addEventListener("copy", (event) => this.#copy(cell, event));
                place.addEventListener("keydown", (event) => {
                    if (event.key === "Enter" && event.target === place) {
                        event.preventDefault();
                        this.#edit(cell);
                    }
                });
                this.#places.push(place);
            }
        }
    }

    #goTo(cell: number): void {
        this.#follow.checked = false;
        this.#scrollTo(cell);
        this.#select(cell);
        this.#places[cell].focus({ preventScroll: true });
    }

    /** Put a box around this cell. SEAC can go on changing it. */
    #select(cell: number): void {
        if (this.#selected !== undefined) {
            this.#places[this.#selected].classList.remove("selected");
        }
        this.#selected = cell;
        this.#places[cell].classList.add("selected");
    }

    /** Copy the word in this cell, unless the visitor has selected some text to copy. */
    #copy(cell: number, event: ClipboardEvent): void {
        const isTextSelected = getSelection()?.isCollapsed === false;

        if (!isTextSelected && this.#editing === undefined) {
            event.clipboardData?.setData(
                "text/plain",
                this.#seac.bus.peek(cell).toString(),
            );
            event.preventDefault();
        }
    }

    /** Let the visitor type a word. Enter puts it in the cell and goes on to the next one. */
    #edit(cell: number): void {
        if (this.#editing === cell) {
            return;
        }
        const place = this.#places[cell];
        const input = document.createElement("input");

        input.value = this.#seac.bus.peek(cell).toString();
        input.setAttribute("aria-label", `Word for cell ${cellName(cell)}`);
        input.autocomplete = "off";
        input.spellcheck = false;

        const close = (): void => {
            if (this.#editing === cell) {
                this.#editing = undefined;
                this.#shown[cell] = undefined;
                input.remove();
                this.#legend.hidden = false;
                this.#editingNote.hidden = true;
                this.refresh();
            }
        };
        input.addEventListener("blur", close);
        input.addEventListener("input", () => input.setCustomValidity(""));
        input.addEventListener("keydown", (event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
                close();
                place.focus({ preventScroll: true });
            }
            if (event.key === "Enter") {
                event.preventDefault();
                try {
                    this.#seac.bus.poke(cell, Word.parse(input.value));
                } catch {
                    input.setCustomValidity(
                        "Type up to 11 digits, 0 to 9 and A to F. For a negative number, end with a minus sign.",
                    );
                    input.reportValidity();
                    return;
                }
                close();
                if (cell + 1 < CELLS) {
                    this.#scrollTo(cell + 1);
                    this.#edit(cell + 1);
                }
            }
        });

        // Moving to the new box closes the one that was open, so do that first.
        (document.activeElement as HTMLElement | null)?.blur();
        this.#editing = cell;
        this.#select(cell);
        this.#legend.hidden = true;
        this.#editingNote.hidden = false;
        this.#editingNote.textContent = `Changing ${cellName(cell)}. Enter saves, Escape cancels. SEAC can still use this cell.`;
        place.replaceChildren(input);
        input.focus({ preventScroll: true });
        input.select();
    }

    /** If this cell is out of sight, move the list to show it. */
    #scrollTo(cell: number): void {
        const row = this.#places[cell].parentElement!;
        const height = row.offsetHeight;
        const top = this.#dump.scrollTop + height; // The headings cover one line.
        const bottom = this.#dump.scrollTop + this.#dump.clientHeight;

        if (row.offsetTop < top || row.offsetTop + height > bottom) {
            this.#dump.scrollTop = row.offsetTop - 2 * height;
        }
        this.#scrolledTo = this.#dump.scrollTop;
    }
}
