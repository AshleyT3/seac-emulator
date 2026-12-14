/**
 * The selection circuits. They connect SEAC to one input-output unit at a time: the
 * teletype, or one of the magnetic wire and tape units.
 *
 * An instruction can choose a unit by number. If it does not, the INPUT UNIT and
 * OUTPUT UNIT switches on the control panel decide.
 */

import { NotEmulated, type Bus } from "./bus.ts";
import type { Device, DeviceCollection, DeviceName } from "./input-output-devices.ts";

/** What the INPUT UNIT and OUTPUT UNIT switches can be set to. */
export type UnitSwitch = DeviceName | "OFF";

/** Each number has exactly two of its five binary digits set to 1. */
const UNIT_NUMBERS: ReadonlyMap<number, DeviceName> = new Map([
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

/** The name of the unit with this number, or undefined if there is none. */
export function unitName(number: number): DeviceName | undefined {
    return UNIT_NUMBERS.get(number);
}

export class SelectionCircuits {
    // Switches on the control panel.
    inputUnit: UnitSwitch = "IN";
    outputUnit: UnitSwitch = "TEL";

    #bus: Bus;
    #devices: DeviceCollection;

    constructor(bus: Bus, devices: DeviceCollection) {
        this.#bus = bus;
        this.#devices = devices;

        // What manual control and the automonitor print goes to the OUTPUT UNIT.
        bus.connectPrinter((word) => this.#onSwitch(this.outputUnit)?.write(word));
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

        const name = unitName(number);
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
