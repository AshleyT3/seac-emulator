/**
 * The input-output section. It connects SEAC to one unit at a time and moves words
 * between that unit and memory during phase 4.
 *
 * An instruction can name a unit by number. If it does not, the INPUT UNIT and
 * OUTPUT UNIT switches on the control panel decide.
 */

import { NotEmulated, type Bus, type Phase, type Unit } from "./bus.ts";
import { Operation } from "./instruction.ts";
import { MagneticDrive } from "./magnetic-drive.ts";
import { Teletype } from "./teletype.ts";
import type { Word } from "./word.ts";

/** Something SEAC can read from and write to. */
export interface Device {
    readonly name: string;
    /** The next word, or undefined if there is none to read yet. */
    read(): Word | undefined;
    write(word: Word): void;
    reverse(count: number): void;
}

export type UnitName =
    "TEL" | "IN" | "OUT" | "PP1" | "PP2" | "PP3" | "PP4" | "H" | "I" | "J";

/** Each number has exactly two of its five binary digits set to 1. */
const UNIT_NUMBERS: ReadonlyMap<number, UnitName> = new Map([
    [0x03, "TEL"],
    [0x05, "IN"],
    [0x06, "OUT"],
    [0x09, "PP1"],
    [0x0a, "PP2"],
    [0x0c, "PP3"],
    [0x11, "PP4"],
    [0x12, "H"],
    [0x14, "I"],
    [0x18, "J"],
]);

export class InputOutput implements Unit {
    readonly name = "input-output";

    // Switches on the control panel.
    inputUnit: UnitName = "IN";
    outputUnit: UnitName = "TEL";

    readonly teletype = new Teletype();

    #bus: Bus;
    #devices = new Map<UnitName, Device>();
    #wordsMoved: number = 0;

    constructor(bus: Bus) {
        this.#bus = bus;

        for (const name of UNIT_NUMBERS.values()) {
            this.#devices.set(
                name,
                name === "TEL" ? this.teletype : new MagneticDrive(name),
            );
        }
    }

    /** One of the magnetic drives, for loading a program or looking at output. */
    drive(name: Exclude<UnitName, "TEL">): MagneticDrive {
        return this.#devices.get(name) as MagneticDrive;
    }

    onPhase(phase: Phase): void {
        if (phase === 1) {
            this.#wordsMoved = 0;
        }
        if (phase !== 4) {
            return;
        }

        switch (this.#bus.instruction.operation) {
            case Operation.Input:
                this.#input();
                break;

            case Operation.Output:
                this.#output();
                break;

            case Operation.Reverse:
                this.#deviceFor(this.inputUnit).reverse(
                    this.#bus.instruction.wordCount,
                );
                break;
        }
    }

    /**
     * Read words into memory, starting at gamma. If the unit has no word to give,
     * SEAC waits here. Phase 4 is tried again later and carries on where it was.
     */
    #input(): void {
        const device = this.#deviceFor(this.inputUnit);
        const { gamma, wordCount } = this.#bus.instruction;
        this.#requireStartOfTank();

        while (this.#wordsMoved < wordCount) {
            const word = device.read();
            if (word === undefined) {
                this.#bus.waiting = true;
                this.#bus.announce({
                    kind: "waiting",
                    unit: device.name,
                    direction: "input",
                });
                return;
            }
            this.#bus.writeMemory(gamma + this.#wordsMoved, word, device.name);
            this.#wordsMoved++;
        }
    }

    /** Write words out from memory, starting at gamma. */
    #output(): void {
        const device = this.#deviceFor(this.outputUnit);
        const { gamma, wordCount } = this.#bus.instruction;
        this.#requireStartOfTank();

        for (let i = 0; i < wordCount; i++) {
            device.write(this.#bus.readMemory(gamma + i, device.name));
        }
    }

    #deviceFor(switchSetting: UnitName): Device {
        const number = this.#bus.instruction.unitNumber;
        const name = number === 0 ? switchSetting : UNIT_NUMBERS.get(number);
        const device = name === undefined ? undefined : this.#devices.get(name);

        if (device === undefined) {
            throw new NotEmulated(
                `There is no input-output unit number ${number.toString(16)}`,
            );
        }
        return device;
    }

    /**
     * Eight words must start at the beginning of a tank: a cell number that is a
     * multiple of 8. The manual does not say what SEAC did otherwise.
     */
    #requireStartOfTank(): void {
        const { gamma, wordCount } = this.#bus.instruction;

        if (wordCount === 8 && gamma % 8 !== 0) {
            throw new NotEmulated(
                `Eight words cannot start at cell ${gamma.toString(16)}: not a multiple of 8`,
            );
        }
    }
}
