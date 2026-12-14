/**
 * Types what the teletype prints, one character at a time.
 *
 * "The Teletype equipment operates at six characters per second ... an equivalent speed
 * of two seconds per word." (NBS Circular 551, chapter 1, "Input-Output")
 */

const MILLISECONDS_PER_CHARACTER = 1000 / 6;

/** After a pause, such as a hidden browser tab, do not try to catch up. */
const LONGEST_FRAME = 100;

/** What typing sounds like. */
export interface TypingSound {
    type(character: string): void;
    returnCarriage(): void;
}

export class Typist {
    /** Type each character, or have whole words appear at once, without sound. */
    instant: boolean = false;

    /** What is on the paper so far. */
    typed: string = "";

    #paper: readonly string[];
    #sound: TypingSound;

    #toType: string = "";
    #linesTaken: number = 0;
    #lastLineTaken: string = "";

    #lastTick: number = 0;
    #owed: number = 0;

    /** `paper` is the teletype's: every line SEAC has printed. */
    constructor(paper: readonly string[], sound: TypingSound) {
        this.#paper = paper;
        this.#sound = sound;
    }

    /** SEAC waits while this is true. */
    get busy(): boolean {
        return !this.instant && (this.#toType !== "" || this.#hasMore());
    }

    /** Type what is due since the last call. */
    tick(now: number): void {
        const elapsed = Math.min(now - this.#lastTick, LONGEST_FRAME);
        this.#lastTick = now;
        this.#takeFromPaper();

        if (this.instant) {
            this.finish();
            return;
        }
        // Nothing to type: the next character can come at once.
        this.#owed = this.#toType === "" ? 0 : this.#owed + elapsed;

        while (this.#toType !== "" && this.#owed >= 0) {
            this.#owed -= MILLISECONDS_PER_CHARACTER;
            this.#typeOne();
        }
    }

    /** Put everything on the paper now, without sound. */
    finish(): void {
        this.#takeFromPaper();
        this.typed += this.#toType;
        this.#toType = "";
    }

    /** The paper was torn off. */
    startOver(): void {
        this.typed = "";
        this.#toType = "";
        this.#linesTaken = 0;
        this.#lastLineTaken = "";
    }

    #typeOne(): void {
        // Going to a new line takes no time of its own, so a word takes two seconds.
        if (this.#toType.startsWith("\n")) {
            this.#sound.returnCarriage();
            this.typed += "\n";
            this.#toType = this.#toType.slice(1);
        }
        const character = this.#toType.charAt(0);
        this.#toType = this.#toType.slice(1);
        this.typed += character;
        this.#sound.type(character);
    }

    #hasMore(): boolean {
        return (
            this.#paper.length !== this.#linesTaken ||
            (this.#paper.at(-1) ?? "") !== this.#lastLineTaken
        );
    }

    /** Copy what SEAC has printed since the last time. The last line may have grown. */
    #takeFromPaper(): void {
        if (!this.#hasMore()) {
            return;
        }
        if (this.#linesTaken > 0) {
            const sameLine = this.#paper[this.#linesTaken - 1];
            this.#toType += sameLine.slice(this.#lastLineTaken.length);
        }
        for (const line of this.#paper.slice(this.#linesTaken)) {
            const isFirst = this.#linesTaken === 0;
            this.#toType += (isFirst ? "" : "\n") + line;
            this.#linesTaken++;
        }
        this.#lastLineTaken = this.#paper.at(-1) ?? "";
    }
}
