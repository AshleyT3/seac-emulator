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

/** What the INPUT UNIT and OUTPUT UNIT switches can be set to. */
export type UnitSwitch = UnitName | "OFF";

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
    inputUnit: UnitSwitch = "IN";
    outputUnit: UnitSwitch = "TEL";

    readonly teletype = new Teletype();

    #bus: Bus;
    #devices = new Map<UnitName, Device>();
    #wordsMoved: number = 0;

    constructor(bus: Bus) {
        this.#bus = bus;
        bus.connectPrinter((word) =>
            this.#selectedDevice(this.outputUnit)?.write(word),
        );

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
                this.#deviceFor(this.inputUnit)?.reverse(this.#wordCount);
                break;
        }
    }

    /**
     * Read words into memory, starting at gamma. If the unit has no word to give,
     * SEAC waits here. Phase 4 is tried again later and carries on where it was.
     */
    #input(): void {
        const device = this.#deviceFor(this.inputUnit);
        const { gamma } = this.#bus.instruction;
        this.#requireStartOfTank();

        while (this.#wordsMoved < this.#wordCount) {
            const word = device?.read();
            if (word === undefined) {
                this.#wait(device, "input");
                return;
            }
            // While inserting, every word goes to the same cell.
            const offset = this.#bus.inserting ? 0 : this.#wordsMoved;
            this.#bus.writeMemory(gamma + offset, word, device!.name);
            this.#wordsMoved++;
        }
    }

    /** Write words out from memory, starting at gamma. */
    #output(): void {
        const device = this.#deviceFor(this.outputUnit);
        const { gamma } = this.#bus.instruction;
        this.#requireStartOfTank();

        if (device === undefined) {
            this.#wait(device, "output");
            return;
        }
        for (let i = 0; i < this.#wordCount; i++) {
            device.write(this.#bus.readMemory(gamma + i, device.name));
        }
    }

    #wait(device: Device | undefined, direction: "input" | "output"): void {
        this.#bus.waiting = true;
        this.#bus.announce({ kind: "waiting", unit: device?.name ?? "OFF", direction });
    }

    /**
     * One word if beta is odd. Otherwise eight, unless the operator has set WORD BLOCK
     * to SINGLE or is inserting a word.
     */
    get #wordCount(): 1 | 8 {
        if (this.#bus.instruction.wordCount === 1 || this.#bus.wordBlock === "SINGLE") {
            return 1;
        }
        return this.#bus.inserting && this.#bus.wordBlock !== "EIGHT" ? 1 : 8;
    }

    /** The unit for this instruction, or undefined if the switch is OFF. */
    #deviceFor(switchSetting: UnitSwitch): Device | undefined {
        const number = this.#bus.instruction.unitNumber;
        if (number === 0) {
            return this.#selectedDevice(switchSetting);
        }

        const name = UNIT_NUMBERS.get(number);
        if (name === undefined) {
            throw new NotEmulated(
                `There is no input-output unit number ${number.toString(16)}`,
            );
        }
        return this.#devices.get(name);
    }

    #selectedDevice(switchSetting: UnitSwitch): Device | undefined {
        return switchSetting === "OFF" ? undefined : this.#devices.get(switchSetting);
    }

    /**
     * Eight words must start at the beginning of a tank: a cell number that is a
     * multiple of 8. The manuals do not say what SEAC did otherwise.
     */
    #requireStartOfTank(): void {
        const { gamma } = this.#bus.instruction;

        if (this.#wordCount === 8 && gamma % 8 !== 0) {
            throw new NotEmulated(
                `Eight words cannot start at cell ${gamma.toString(16)}: not a multiple of 8`,
            );
        }
    }
}
