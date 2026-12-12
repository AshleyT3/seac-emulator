/**
 * SEAC, put together from its parts.
 *
 *     control unit ----+
 *     arithmetic unit -+-- bus --+-- acoustic memory
 *     input-output ----+         +-- electrostatic memory
 */

import { AcousticMemory } from "./acoustic-memory.ts";
import { ArithmeticUnit } from "./arithmetic-unit.ts";
import { Bus } from "./bus.ts";
import { ControlUnit } from "./control-unit.ts";
import { ElectrostaticMemory } from "./electrostatic-memory.ts";
import { InputOutput } from "./input-output.ts";
import { ManualControl } from "./manual-control.ts";

export class Seac {
    readonly bus = new Bus();
    readonly control = new ControlUnit(this.bus);
    readonly arithmetic = new ArithmeticUnit(this.bus);
    readonly inputOutput = new InputOutput(this.bus);
    readonly manual = new ManualControl(this.bus, this.control);

    constructor() {
        this.bus.connect(this.control, this.arithmetic, this.inputOutput);
        this.bus.connectMemory(new AcousticMemory(), new ElectrostaticMemory());
    }
}
