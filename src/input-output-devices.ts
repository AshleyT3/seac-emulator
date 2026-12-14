/**
 * The devices SEAC reads words from and writes words to, and the collection of those
 * that are connected.
 */

import { NotEmulated } from "./bus.ts";
import type { Word } from "./word.ts";

/** The names on the INPUT UNIT and OUTPUT UNIT switches. */
export type DeviceName =
    "TEL" | "IN" | "OUT" | "PP1" | "PP2" | "PP3" | "PP4" | "H" | "I" | "J";

export interface Device {
    readonly name: DeviceName;
    /** Put in words for SEAC to read, in place of any that were there. */
    load(words: readonly Word[]): void;
    /** How many words it holds that SEAC has not read yet. */
    readonly wordsWaiting: number;
    /** The next word, or undefined if there is none to read yet. */
    read(): Word | undefined;
    write(word: Word): void;
    /** Go back this many words. */
    reverse(count: number): void;
}

/** A device that keeps a row of words, on magnetic wire or tape. */
export class InputOutputDevice implements Device {
    readonly name: DeviceName;

    #words: Word[] = [];
    #position: number = 0;

    constructor(name: DeviceName) {
        this.name = name;
    }

    load(words: readonly Word[]): void {
        this.#words = [...words];
        this.#position = 0;
    }

    /** Everything on it, whether read yet or not. */
    get words(): readonly Word[] {
        return this.#words;
    }

    get wordsWaiting(): number {
        return this.#words.length - this.#position;
    }

    read(): Word | undefined {
        if (this.#position >= this.#words.length) {
            return undefined;
        }
        return this.#words[this.#position++];
    }

    write(word: Word): void {
        this.#words[this.#position++] = word;
    }

    reverse(count: number): void {
        this.#position = Math.max(0, this.#position - count);
    }
}

/** The devices that are connected to SEAC. */
export class DeviceCollection {
    #devices = new Map<DeviceName, Device>();

    constructor(...devices: Device[]) {
        devices.forEach((device) => this.add(device));
    }

    add(device: Device): void {
        this.#devices.set(device.name, device);
    }

    get(name: DeviceName): Device {
        const device = this.#devices.get(name);
        if (device === undefined) {
            throw new NotEmulated(`Nothing is connected to ${name}`);
        }
        return device;
    }
}
