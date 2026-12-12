/**
 * The selection circuits. They connect SEAC to one input-output unit at a time: the
 * teletype, or one of the magnetic wire and tape drives.
 *
 * An instruction can choose a unit by number. If it does not, the INPUT UNIT and
 * OUTPUT UNIT switches on the control panel decide.
 */

import { NotEmulated, type Bus } from "./bus.ts";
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

export class SelectionCircuits {
    // Switches on the control panel.
    inputUnit: UnitSwitch = "IN";
    outputUnit: UnitSwitch = "TEL";

    readonly teletype = new Teletype();

    #bus: Bus;
    #devices = new Map<UnitName, Device>();

    constructor(bus: Bus) {
        this.#bus = bus;

        for (const name of UNIT_NUMBERS.values()) {
            this.#devices.set(
                name,
                name === "TEL" ? this.teletype : new MagneticDrive(name),
            );
        }

        // What manual control and the automonitor print goes to the OUTPUT UNIT.
        bus.connectPrinter((word) => this.#onSwitch(this.outputUnit)?.write(word));
    }

    /** One of the magnetic drives, for loading a program or looking at output. */
    drive(name: Exclude<UnitName, "TEL">): MagneticDrive {
        return this.#devices.get(name) as MagneticDrive;
    }

    /** The unit to read from, or undefined if the switch is OFF. */
    get forInput(): Device | undefined {
        return this.#choose(this.inputUnit);
    }

    /** The unit to write to, or undefined if the switch is OFF. */
    get forOutput(): Device | undefined {
        return this.#choose(this.outputUnit);
    }

    #choose(panelSwitch: UnitSwitch): Device | undefined {
        const number = this.#bus.instruction.unitNumber;
        if (number === 0) {
            return this.#onSwitch(panelSwitch);
        }

        const name = UNIT_NUMBERS.get(number);
        if (name === undefined) {
            throw new NotEmulated(
                `There is no input-output unit number ${number.toString(16)}`,
            );
        }
        return this.#devices.get(name);
    }

    #onSwitch(panelSwitch: UnitSwitch): Device | undefined {
        return panelSwitch === "OFF" ? undefined : this.#devices.get(panelSwitch);
    }
}
