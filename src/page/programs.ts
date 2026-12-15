/**
 * The programs in the library, and what a visitor needs to know to run each one: the
 * tapes to load, the switches to set, what to do after that, and which cells to watch.
 */

import type { WatchedCell } from "../watched-cells.ts";

export type LoadUnit = "IN" | "TEL";

/** Words for SEAC to read, from a file in `programs/`. */
export interface Tape {
    name: string;
    file: string;
    unit: LoadUnit;
}

/** A switch on the control panel, and where to turn it. */
export interface Setting {
    name: string;
    value: string;
}

/** Something to do once SEAC is set up. */
export interface Step {
    text: string;
    /**
     * The step is done when SEAC gets the instruction in this cell. Or, for "CLEAR", when it
     * has read the eight words that it reads with INSTRUCTION on CLEAR.
     */
    until?: number | "CLEAR";
}

export interface Program {
    title: string;
    about: string;
    /** A page with more about the program, opened in its own tab. */
    page?: { text: string; href: string };
    tapes: readonly Tape[];
    /** RUN-HALT goes on RUN for every program, so it is not listed. */
    settings: readonly Setting[];
    steps: readonly Step[];
    watch: readonly WatchedCell[];
}

const program = (file: string): Tape => ({ name: "the program", file, unit: "IN" });

const COIN = ["0 (tails)", "1 (heads)"];

export const PROGRAMS: readonly Program[] = [
    {
        title: "Triangular Numbers",
        about: "SEAC prints 1, then 1 + 2, then 1 + 2 + 3, and so on: 100 numbers.",
        tapes: [program("triangular-numbers.txt")],
        settings: [
            { name: "INPUT UNIT", value: "IN" },
            { name: "HALT PHASE", value: "BREAKPOINT" },
        ],
        steps: [
            {
                text: "Press START. SEAC prints in hexadecimal, so 10 is printed as A.",
                until: 0x00c,
            },
        ],
        watch: [
            { cell: 0x00f, name: "Last number added", kind: "count" },
            { cell: 0x010, name: "Total", kind: "count" },
        ],
    },
    {
        title: "Coin toss game (Russell Kirsch, 1956)",
        about: "SEAC guesses your next coin toss, and learns from you as you play.",
        page: { text: "Kirsch's own papers for it", href: "coin-toss.html" },
        tapes: [
            program("kirsch-ai.txt"),
            {
                name: "the starting values",
                file: "kirsch-ai-starting-values.txt",
                unit: "TEL",
            },
        ],
        settings: [{ name: "HALT PHASE", value: "NORMAL" }],
        steps: [
            {
                text: "Press START. SEAC reads the program, prints a word and halts.",
                until: 0x004,
            },
            {
                text: "Press START. SEAC prints the sum of the program and halts. Kirsch could check that it was read correctly.",
                until: 0x20c,
            },
            {
                text: "Press START. SEAC reads the starting values and makes a guess.",
                until: 0x001,
            },
            {
                text: "Type 1 for heads or 0 for tails, and press Enter. If SEAC guessed the same, it wins. If not, you win.",
                until: 0x21a,
            },
            {
                text: "Keep going, and try to fool SEAC. Every 10 tosses it prints your wins, its wins and the difference, with a minus if you are ahead. At 10 ahead, the game is over and it prints a row of Ds.",
                until: 0x245,
            },
        ],
        watch: [
            { cell: 0x2c9, name: "SEAC's guess", kind: "secret", meanings: COIN },
            { cell: 0x2ca, name: "Your toss", meanings: COIN },
            { cell: 0x2cb, name: "Tosses so far", kind: "count" },
            { cell: 0x2cc, name: "SEAC's wins", kind: "count" },
            { cell: 0x2cd, name: "Your wins", kind: "count" },
        ],
    },
    {
        title: "Coin toss game against Kirsch's 1954 opponent",
        about: "SEAC plays against a routine made to beat it. The more SEAC learns, the more it loses.",
        page: { text: "Kirsch's own papers for it", href: "coin-toss.html" },
        tapes: [
            program("kirsch-ai.txt"),
            {
                name: "the opponent",
                file: "kirsch-ai-1954-opponent.txt",
                unit: "TEL",
            },
        ],
        settings: [{ name: "HALT PHASE", value: "NORMAL" }],
        steps: [
            {
                text: "Press START. SEAC reads the program, prints a word and halts.",
                until: 0x004,
            },
            {
                text: "Press START. SEAC prints the sum of the program and halts.",
                until: 0x20c,
            },
            {
                text: "Turn INPUT UNIT to TEL and INSTRUCTION to CLEAR, then press START. SEAC reads the first half of the opponent.",
                until: "CLEAR",
            },
            {
                text: "Turn INSTRUCTION to NORMAL, then press START. SEAC reads the rest, and the game begins.",
                until: 0x001,
            },
            {
                text: "Watch them play. Every 20 tosses SEAC prints the opponent's wins, its own wins and the difference, with a minus if the opponent is ahead. At 25 ahead, the game is over and it prints a row of Ds.",
                until: 0x245,
            },
            {
                text: "Now let SEAC look back at 5 tosses, not 4. Open Show the program and choose the opponent's tape. Near the end, change 00000F to 00001F. Then set it up again.",
            },
        ],
        watch: [
            { cell: 0x2c9, name: "SEAC's guess", meanings: COIN },
            { cell: 0x2ca, name: "Opponent's toss", meanings: COIN },
            { cell: 0x2cb, name: "Tosses so far", kind: "count" },
            { cell: 0x2cc, name: "SEAC's wins", kind: "count" },
            { cell: 0x2cd, name: "Opponent's wins", kind: "count" },
        ],
    },
    {
        title: "Decimal to binary and back (Frances R. Froberger, 1952)",
        about: "Type a number. SEAC prints it in binary, then in decimal again.",
        tapes: [program("decimal-and-binary.txt")],
        settings: [{ name: "INPUT UNIT", value: "IN" }],
        steps: [
            {
                text: "Press START. SEAC reads the program and waits for a number.",
                until: 0x020,
            },
            {
                text: "Type 1954 and press Enter. SEAC prints 7A2, which is 1954 in binary with a hexadecimal digit for every four binary digits. Then it prints 1954 again.",
                until: 0x021,
            },
            { text: "Type any whole number you like, up to 11 digits." },
        ],
        watch: [{ cell: 0x00d, name: "The number" }],
    },
    {
        title: "Square root (J. H. Levin and Lambert S. Joel, 1952-1953)",
        about: "Type a number under 4. SEAC prints its square root.",
        tapes: [program("square-root.txt")],
        settings: [{ name: "INPUT UNIT", value: "IN" }],
        steps: [
            {
                text: "Press START. SEAC reads the program and waits for a number.",
                until: 0x11a,
            },
            {
                text: "Type 20000000000 and press Enter. That is 2, because the first of the 11 digits is the whole number. SEAC prints 14142135624, which is 1.4142135624.",
                until: 0x11b,
            },
            { text: "Type any other number under 4. Always type all 11 digits." },
        ],
        watch: [{ cell: 0x00d, name: "The number" }],
    },
];
