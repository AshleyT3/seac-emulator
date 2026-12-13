/**
 * Manual control: the switches and buttons the operator uses to start, halt, step
 * through and look into SEAC.
 *
 * Source: NBS Technical Memorandum 1, "Operation of SEAC Control Panel as of
 * October, 1951". The section for each control is given below.
 */

import { NotEmulated, type Bus, type Phase } from "./bus.ts";
import type { Automonitor } from "./automonitor.ts";
import type { ControlUnit, InstructionSwitch } from "./control-unit.ts";
import { Operation } from "./instruction.ts";

export type RunHalt = "RUN" | "HALT";
export type AddressSwitch = "RESET" | "NORMAL" | "ZERO";
export type PrintOut = "GAMMA" | "NORMAL" | "INSTRUCTION" | "COUNTERS";
export type HaltPhase = "NONE" | "NORMAL" | "BREAKPOINT" | "SINGLE";

export class ManualControl {
    /** RUN keeps going after START. HALT stops after each instruction. (I) */
    runHalt: RunHalt = "HALT";

    /**
     * Where START gets its instruction. Anything but NORMAL also halts afterward. (III)
     *
     * NORMAL  the next instruction of the program
     * INSERT  an instruction to read one word into cell 000
     * HOLD    the same instruction again
     * CLEAR   an instruction to read eight words into cells 000 to 007
     */
    instruction: InstructionSwitch = "NORMAL";

    /** ZERO takes the next instruction from cell 000, then halts. (V) */
    address: AddressSwitch = "NORMAL";

    /** If not NORMAL, START prints something and does nothing else. (VII) */
    printOut: PrintOut = "NORMAL";

    /**
     * NONE        never halt because of the instruction
     * NORMAL      halt after a negative output instruction
     * BREAKPOINT  halt after any negative instruction
     * SINGLE      halt after every phase (VIII)
     */
    haltPhase: HaltPhase = "BREAKPOINT";

    #bus: Bus;
    #control: ControlUnit;
    #automonitor: Automonitor;
    #running: boolean = false;

    constructor(bus: Bus, control: ControlUnit, automonitor: Automonitor) {
        this.#bus = bus;
        this.#control = control;
        this.#automonitor = automonitor;
    }

    get running(): boolean {
        return this.#running;
    }

    /** The START button. */
    start(): void {
        if (this.#running) {
            return;
        }
        this.#haltIfNotEmulated(() => {
            if (this.printOut !== "NORMAL") {
                this.#printOut();
                return;
            }
            this.#automonitor.onStart();
            this.#running = true;
        });
    }

    /** The CONTROL CLEAR button. With RUN-HALT on HALT, it also halts SEAC. (IV C) */
    clearControl(): void {
        this.#control.clear();
        this.#automonitor.reset();

        if (this.#running && this.runHalt === "HALT") {
            this.#halt("CONTROL CLEAR was pressed, with RUN-HALT on HALT");
        }
    }

    /** The MEMORY CLEAR button. It clears the memory chosen by the MEMORY switch. (IV B) */
    clearMemory(): void {
        this.#bus.clearMemory();
    }

    /**
     * The IN-OUT HALT button. It gives up on an input or output that cannot finish,
     * as though it had. It only works while INSTRUCTION is off NORMAL. (II)
     */
    haltInputOutput(): void {
        if (this.#bus.waiting && this.instruction !== "NORMAL") {
            this.#control.abandonPhase();
            this.#halt("IN-OUT HALT was pressed");
        }
    }

    /**
     * Run until SEAC halts, has to wait for a unit, or reaches the phase limit.
     * The limit lets a web page run a little at a time and stay responsive.
     */
    run(phaseLimit: number = Infinity): void {
        for (let count = 0; this.#running && count < phaseLimit; count++) {
            this.runPhase();

            if (this.#bus.waiting) {
                return;
            }
        }
    }

    /** Carry out one phase, then decide whether to halt. */
    runPhase(): void {
        const phase = this.#control.phase;

        if (phase === 1) {
            this.#control.instructionSwitch = this.instruction;
            this.#control.addressSelector.startAtZero = this.address === "ZERO";
        }

        this.#haltIfNotEmulated(() => {
            this.#control.runPhase();

            if (this.#bus.waiting) {
                return;
            }
            this.#automonitor.afterPhase(phase);

            const reason = this.#reasonToHalt(phase);
            if (reason !== undefined) {
                this.#halt(reason);
            }
        });
    }

    /** If SEAC is asked for something this emulator does not do, halt and say what. */
    #haltIfNotEmulated(action: () => void): void {
        try {
            action();
        } catch (error) {
            if (!(error instanceof NotEmulated)) {
                throw error;
            }
            this.#halt(error.message);
        }
    }

    #reasonToHalt(finishedPhase: Phase): string | undefined {
        const { negative, operation } = this.#bus.instruction;

        if (this.haltPhase === "SINGLE") {
            return `HALT PHASE is on SINGLE, and phase ${finishedPhase} is done`;
        }
        if (finishedPhase !== 4) {
            return undefined;
        }
        if (this.instruction !== "NORMAL") {
            return `INSTRUCTION is on ${this.instruction}`;
        }
        if (this.address !== "NORMAL") {
            return `ADDRESS is on ${this.address}`;
        }
        if (this.runHalt === "HALT") {
            return "RUN-HALT is on HALT";
        }
        if (this.haltPhase === "BREAKPOINT" && negative) {
            return "HALT PHASE is on BREAKPOINT, and the instruction was negative";
        }
        if (this.haltPhase === "NORMAL" && negative && operation === Operation.Output) {
            return "HALT PHASE is on NORMAL, and the output instruction was negative";
        }
        return undefined;
    }

    /** What START does when PRINT OUT is not on NORMAL. (VII) */
    #printOut(): void {
        // INSERT and CLEAR empty the instruction loop first, which makes gamma 000.
        if (this.instruction === "INSERT" || this.instruction === "CLEAR") {
            this.#control.holdNothing();
        }

        switch (this.printOut) {
            case "INSTRUCTION":
                this.#bus.print(this.#bus.instruction.word);
                break;
            case "GAMMA":
                this.#printGamma(this.#bus.wordBlock === "EIGHT");
                break;
            case "COUNTERS":
                this.#bus.print(this.#control.addresses);
                break;
        }
        this.#halt(`PRINT OUT is on ${this.printOut}`);
    }

    #printGamma(wholeTank: boolean = false): void {
        const { gamma } = this.#bus.instruction;
        const count = wholeTank && gamma % 8 === 0 ? 8 : 1;

        for (let i = 0; i < count; i++) {
            this.#bus.print(this.#bus.peek(gamma + i));
        }
    }

    #halt(reason: string): void {
        this.#running = false;
        this.#bus.announce({ kind: "halt", reason });
    }
}
