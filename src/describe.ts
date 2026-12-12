/** Says in plain words what an instruction does. */

import { Operation, type Instruction } from "./instruction.ts";

/** A cell number the way SEAC's coders wrote it: three hexadecimal digits. */
export function cellName(cell: number): string {
    return cell.toString(16).toUpperCase().padStart(3, "0");
}

export function describe(instruction: Instruction): string {
    const a = cellName(instruction.alpha);
    const b = cellName(instruction.beta);
    const c = cellName(instruction.gamma);
    const d = cellName(instruction.delta);
    const words = instruction.wordCount === 1 ? "one word" : "eight words";
    const next = `Then go to ${d}.`;

    switch (instruction.operation) {
        case Operation.Input:
            return `Read ${words} into memory at ${c}. ${next}`;
        case Operation.LogicalTransfer:
            return `Copy the digits of ${a} chosen by ${b} into ${c}. ${next}`;
        case Operation.Clear:
            return `Clear ${c} to zero. ${next}`;
        case Operation.LogicalProduct:
            return a === b
                ? `Copy ${a} into ${c}. ${next}`
                : `Keep the digits that are 1 in both ${a} and ${b}, and put them in ${c}. ${next}`;
        case Operation.Subtract:
            return `Take the number in ${b} away from the one in ${a} and put the result in ${c}. ${next}`;
        case Operation.Add:
            return `Add the numbers in ${a} and ${b} and put the sum in ${c}. ${next}`;
        case Operation.File:
            return `Put the address of this instruction, and of the one before it, in ${c}. ${next}`;
        case Operation.Reverse:
            return `Run the tape back ${words}. ${next}`;
        case Operation.MultiplyHigh:
            return `Multiply the number in ${a} by the one in ${b} and put the first digits in ${c}. ${next}`;
        case Operation.MultiplyRounded:
            return `Multiply the number in ${a} by the one in ${b}, round, and put the first digits in ${c}. ${next}`;
        case Operation.MultiplyLow:
            return `Multiply the number in ${a} by the one in ${b} and put the last digits in ${c}. ${next}`;
        case Operation.Divide:
            return `Divide the number in ${b} by the one in ${a} and put the quotient in ${c}. ${next}`;
        case Operation.CompareAlgebraic:
            return `If the number in ${a} is less than the one in ${b}, go to ${c}. Otherwise go to ${d}.`;
        case Operation.CompareAbsolute:
            return `If the number in ${a} is less than the one in ${b}, ignoring signs, go to ${c}. Otherwise go to ${d}.`;
        case Operation.CompareEqual:
            return `If the words in ${a} and ${b} are different, go to ${c}. Otherwise go to ${d}.`;
        case Operation.Output:
            return `Print or record ${words} from memory at ${c}. ${next}`;
        default:
            return "";
    }
}
