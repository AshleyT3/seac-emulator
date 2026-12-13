/**
 * SEAC, put together from its parts.
 *
 *             devices
 *                |
 *       selection circuits
 *                |
 *          input-output
 *                |
 *     +-------- bus --------+------------------+
 *     |          |          |                  |
 *  control   arithmetic  acoustic        electrostatic
 *   unit       unit       memory            memory
 *
 * The control unit includes the address selector. Manual control and the automonitor
 * work along with it: one is the operator's switches, the other prints each step.
 *
 * This follows the block diagrams in NBS Circular 551, chapter 1, with some parts left
 * out to keep it simple.
 */

import { AcousticMemory } from "./acoustic-memory.ts";
import { ArithmeticUnit } from "./arithmetic-unit.ts";
import { Automonitor } from "./automonitor.ts";
import { Bus } from "./bus.ts";
import { ControlUnit } from "./control-unit.ts";
import { ElectrostaticMemory } from "./electrostatic-memory.ts";
import { InputOutput } from "./input-output.ts";
import { DeviceCollection, InputOutputDevice } from "./input-output-devices.ts";
import { ManualControl } from "./manual-control.ts";
import { SelectionCircuits } from "./selection-circuits.ts";
import { Teletype } from "./teletype.ts";

export class Seac {
    readonly bus = new Bus();

    readonly control = new ControlUnit(this.bus);
    readonly automonitor = new Automonitor(this.bus, this.control);
    readonly manual = new ManualControl(this.bus, this.control, this.automonitor);

    readonly arithmetic = new ArithmeticUnit(this.bus);

    readonly teletype = new Teletype();
    readonly devices = new DeviceCollection(this.teletype, new InputOutputDevice("IN"));

    readonly selection = new SelectionCircuits(this.bus, this.devices);
    readonly inputOutput = new InputOutput(this.bus, this.selection);

    constructor() {
        this.bus.connect(this.control, this.arithmetic, this.inputOutput);
        this.bus.connectMemory(new AcousticMemory(), new ElectrostaticMemory());
    }
}
