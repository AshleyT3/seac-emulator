/**
 * Turns a program's text into the words that go on a wire cartridge.
 *
 * This is the eSEAC source format from 2008. SEAC itself had nothing like it:
 * people worked the words out by hand. Each line is
 *
 *     cell: word ; comment
 *
 * and the word can be written in any of these ways:
 *
 *     008: 000 001 010 009 OUTPUT -    four addresses, operation, sign
 *     00B: 0400F 04008 5               "four-hex", the way SEAC's coders wrote it
 *     00D: 00000 000064 +              a number
 *     00E: 1-                          a number, leading zeros left out
 *     00F: 0n100                       a decimal number
 *     209,L9: L8 t1 t1 L10 5           labels in place of addresses
 *
 * The cell is only a note for the reader, except that "209,L9" also makes L9 a
 * label for cell 209. Words go on the wire in the order they are written.
 */

import { Instruction } from "./instruction.ts";
import { Word } from "./word.ts";

export interface SourceWord {
    /** The cell the line says this word is for, if it says. */
    cell: number | undefined;
    word: Word;
    line: number;
}

const OPERATION_NAMES: readonly (readonly string[])[] = [
    ["INPUT", "READIN", "READ", "LOAD"],
    ["LOGXFER"],
    ["CLEAR", "SHIFT"],
    ["LOGMULT", "LOGAND"],
    ["SUBTRACT", "SUB"],
    ["ADD", "ADDITION"],
    ["FILE"],
    ["REVERSE", "REVTAPE"],
    ["MULTMAJOR", "MULTHIGH"],
    ["MULTMAJORRND", "MULTHIGHRND"],
    ["MULTMINOR", "MULTLOW"],
    ["DIVIDE", "DIV"],
    ["COMPAREALG", "CMPALG"],
    ["COMPAREABS", "CMPABS"],
    ["EQUALITYTEST", "BASE"],
    ["OUTPUT", "PRINTOUT", "PRINT", "WRITE", "WRITEOUT"],
];

// The pieces that lines are made of.
const CELL = String.raw`^(?<cell>[0-9A-F]*)(?:,(?<label>[G-Z][0-9A-Z]*))?:\s*`;
const OPERATION = String.raw`(?<operation>[0-9A-F]|[A-Z]+)`;
const SIGN = String.raw`\s*(?<sign>[-+]|HALT)?$`;
const LABEL = "[G-Z][0-9A-Z]*";

const line = (body: string): RegExp => new RegExp(CELL + body + SIGN, "i");

const FOUR_ADDRESSES = line(
    String.raw`(?<a>[0-9A-F]{3})\s+(?<b>[0-9A-F]{3})\s+(?<c>[0-9A-F]{3})\s+(?<d>[0-9A-F]{3})\s+${OPERATION}`,
);
const FOUR_HEX = line(String.raw`(?<a>[0-9A-F]{5})\s+(?<b>[0-9A-F]{5})\s+${OPERATION}`);
const SPACED_NUMBER = line(String.raw`(?<a>[0-9A-F]{5}) (?<b>[0-9A-F]{6})`);
const NUMBER = line("(?<a>[0-9A-F]{1,11})");
const DECIMAL_NUMBER = line("0n(?<a>[0-9]+)");
const WITH_LABELS = line(
    String.raw`(?<a>[0-9A-F]{3}|${LABEL})\s+(?<b>[0-9A-F]{2}|${LABEL})\s+` +
        String.raw`(?<c>[0-9A-F]{3}|${LABEL})\s+(?<d>[0-9A-F]{2}|${LABEL})\s+${OPERATION}`,
);

export function assemble(source: string): SourceWord[] {
    const lines = source.split(/\r?\n/).map((text) => text.replace(/;.*$/, "").trim());
    const labels = findLabels(lines);
    const result: SourceWord[] = [];

    lines.forEach((text, index) => {
        if (text === "") {
            return;
        }
        try {
            const cell = /^([0-9A-F]+)[,:]/i.exec(text)?.[1];
            result.push({
                cell: cell === undefined ? undefined : parseInt(cell, 16),
                word: assembleLine(text, labels),
                line: index + 1,
            });
        } catch (error) {
            throw new Error(`Line ${index + 1}: ${(error as Error).message}`);
        }
    });

    return result;
}

/** Labels can be used before the line that makes them, so find them all first. */
function findLabels(lines: string[]): Map<string, number> {
    const labels = new Map<string, number>();

    for (const text of lines) {
        const match = new RegExp(`^([0-9A-F]+),(${LABEL}):`, "i").exec(text);
        if (match !== null) {
            labels.set(match[2].toLowerCase(), parseInt(match[1], 16));
        }
    }
    return labels;
}

function assembleLine(text: string, labels: Map<string, number>): Word {
    let parts: Record<string, string> | undefined;
    const negative = /(-|HALT)$/i.test(text);

    if ((parts = FOUR_ADDRESSES.exec(text)?.groups)) {
        return Instruction.encode(
            address(parts.a),
            address(parts.b),
            address(parts.c),
            address(parts.d),
            operationCode(parts.operation),
            negative,
        );
    }

    if ((parts = FOUR_HEX.exec(text)?.groups)) {
        const digits = BigInt(`0x${parts.a}${parts.b}0`);
        return new Word(digits | BigInt(operationCode(parts.operation)), negative);
    }

    if ((parts = SPACED_NUMBER.exec(text)?.groups)) {
        return new Word(BigInt(`0x${parts.a}${parts.b}`), negative);
    }

    if ((parts = NUMBER.exec(text)?.groups)) {
        return new Word(BigInt(`0x${parts.a}`), negative);
    }

    if ((parts = DECIMAL_NUMBER.exec(text)?.groups)) {
        return new Word(BigInt(parts.a), negative);
    }

    if ((parts = WITH_LABELS.exec(text)?.groups)) {
        const [alpha, beta] = addressPair(parts.a, parts.b, labels);
        const [gamma, delta] = addressPair(parts.c, parts.d, labels);
        const operation = operationCode(parts.operation);

        return Instruction.encode(alpha, beta, gamma, delta, operation, negative);
    }

    throw new Error(`cannot understand "${text}"`);
}

function address(hex: string): number {
    const value = parseInt(hex, 16);
    if (value > 0x3ff) {
        throw new Error(`${hex} is past the last memory cell, 3FF`);
    }
    return value;
}

/**
 * In four-hex, two addresses of 10 digits share 5 hexadecimal digits. The first
 * three hold all of the first address and the top two digits of the second. A label
 * stands for a whole address.
 */
function addressPair(
    first: string,
    second: string,
    labels: Map<string, number>,
): [number, number] {
    const firstLabel = lookUp(first, labels);
    const secondLabel = lookUp(second, labels);
    const shared = firstLabel === undefined ? parseInt(first, 16) : 0;

    return [
        firstLabel ?? shared >> 2,
        secondLabel ?? ((shared & 0b11) << 8) | parseInt(second, 16),
    ];
}

function lookUp(text: string, labels: Map<string, number>): number | undefined {
    if (!/^[G-Z]/i.test(text)) {
        return undefined;
    }
    const cell = labels.get(text.toLowerCase());
    if (cell === undefined) {
        throw new Error(`no line is labeled "${text}"`);
    }
    return cell;
}

function operationCode(text: string): number {
    const named = OPERATION_NAMES.findIndex((names) =>
        names.includes(text.toUpperCase()),
    );
    if (named !== -1) {
        return named;
    }
    if (/^[0-9A-F]$/i.test(text)) {
        return parseInt(text, 16);
    }
    throw new Error(`there is no operation "${text}"`);
}
