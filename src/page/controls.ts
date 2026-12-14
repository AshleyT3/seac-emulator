/** The kinds of things on the control panel: knobs, buttons, a toggle and lamps. */

import { draw, drawImage, drawLabel } from "./svg.ts";

/** A switch that the page can look at and move, as well as the visitor. */
export interface Switch {
    readonly value: string;
    turnTo(value: string): void;
}

/** Called with a few words about a control when someone uses it or points at it. */
export type Explain = (text: string) => void;

export interface Position<Value extends string> {
    value: Value;
    /** What the panel says, if it takes more than one line. */
    label?: string[];
    /** Degrees clockwise from straight up. */
    angle: number;
    about: string;
}

export interface KnobOptions<Value extends string> {
    title: string[];
    x: number;
    y: number;
    positions: readonly Position<Value>[];
    start: Value;
    explain: Explain;
    onTurn(value: Value): void;
}

const STEP_FOR_KEY: Record<string, number> = {
    ArrowRight: 1,
    ArrowUp: 1,
    ArrowLeft: -1,
    ArrowDown: -1,
};

/**
 * A knob. Click a label to turn to it, or click the knob to turn it one step (hold Shift
 * to turn it back). With the keyboard, use the arrow keys.
 */
export class Knob<Value extends string> implements Switch {
    #options: KnobOptions<Value>;
    #group: SVGGElement;
    #image: SVGImageElement;
    #index: number;

    constructor(panel: SVGElement, options: KnobOptions<Value>) {
        const { title, x, y, positions } = options;

        this.#options = options;
        this.#index = positions.findIndex(({ value }) => value === options.start);

        drawLabel(panel, title, x, y - 76, "title");
        this.#group = draw(panel, "g", {
            class: "control",
            role: "slider",
            tabindex: 0,
            "aria-label": title.join(" "),
            "aria-valuemin": 0,
            "aria-valuemax": positions.length - 1,
        });

        positions.forEach((position, index) => this.#drawPosition(position, index));
        this.#image = drawImage(this.#group, "knob.gif", x, y, 36, 65);

        this.#image.addEventListener("click", (event) => {
            const step = event.shiftKey ? positions.length - 1 : 1;
            this.turn((this.#index + step) % positions.length);
        });
        this.#group.addEventListener("keydown", (event) => {
            const step = STEP_FOR_KEY[event.key];
            if (step !== undefined) {
                event.preventDefault();
                this.turn(this.#index + step);
            }
        });
        this.#group.addEventListener("pointerenter", () => this.#explain());
        this.#group.addEventListener("focus", () => this.#explain());
        this.#show();
    }

    get value(): Value {
        return this.#options.positions[this.#index].value;
    }

    turnTo(value: string): void {
        this.#set(this.#options.positions.findIndex((to) => to.value === value));
    }

    /** The visitor turns it. */
    turn(index: number): void {
        this.#set(index);
        this.#explain();
    }

    #set(index: number): void {
        if (index < 0 || index >= this.#options.positions.length) {
            return;
        }
        this.#index = index;
        this.#show();
        this.#options.onTurn(this.value);
    }

    #drawPosition(
        { value, label: lines = [value], angle }: Position<Value>,
        index: number,
    ): void {
        const { x, y } = this.#options;
        const radians = (angle * Math.PI) / 180;
        const across = Math.sin(radians);
        const up = Math.cos(radians);
        const side = across > 0.2 ? "right" : across < -0.2 ? "left" : "center";

        draw(this.#group, "line", {
            x1: x + 38 * across,
            y1: y - 38 * up,
            x2: x + 47 * across,
            y2: y - 47 * up,
            class: "tick",
        });
        const label = draw(this.#group, "g", { class: `position ${side}` });
        // Near the top, extra lines go above. Lower down, they go below, clear of the others.
        const below = up > 0.7 ? 0 : 12 * (lines.length - 1);
        drawLabel(label, lines, x + 51 * across, y - 55 * up + 4 + below);
        label.addEventListener("click", () => this.turn(index));
    }

    #show(): void {
        const { x, y, positions } = this.#options;
        const { angle } = positions[this.#index];

        this.#image.setAttribute("transform", `rotate(${angle} ${x} ${y})`);
        this.#group.setAttribute("aria-valuenow", String(this.#index));
        this.#group.setAttribute("aria-valuetext", this.value);
    }

    #explain(): void {
        const { title, positions, explain } = this.#options;

        explain(
            `${title.join(" ")} is on ${this.value}. ${positions[this.#index].about}`,
        );
    }
}

/** Call `action` when someone clicks a control, or presses Enter or the space bar on it. */
function onUse(group: SVGGElement, action: () => void): void {
    group.addEventListener("click", action);
    group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            action();
        }
    });
}

export interface ButtonOptions {
    name: string;
    x: number;
    y: number;
    about: string;
    explain: Explain;
    onPress(): void;
}

/** Draw a push button. */
export function addButton(panel: SVGElement, options: ButtonOptions): void {
    const { name, x, y, about } = options;
    const group = draw(panel, "g", {
        class: "control button",
        role: "button",
        tabindex: 0,
        "aria-label": name,
    });

    drawImage(group, "button-down.gif", x, y, 30, 29);
    drawImage(group, "button-up.gif", x, y, 30, 29).classList.add("up");

    const explain = (): void => options.explain(`${name}. ${about}`);
    group.addEventListener("pointerenter", explain);
    group.addEventListener("focus", explain);
    onUse(group, () => options.onPress());
}

export interface ToggleOptions {
    name: string;
    x: number;
    y: number;
    up: string;
    down: string;
    explain: Explain;
    about(value: string): string;
    onFlip(value: string): void;
}

/** A toggle switch. It starts in the up position. */
export class Toggle implements Switch {
    #options: ToggleOptions;
    #group: SVGGElement;
    #image: SVGImageElement;
    #value: string;

    constructor(panel: SVGElement, options: ToggleOptions) {
        const { name, x, y, up, down } = options;

        this.#options = options;
        this.#value = up;

        drawLabel(panel, [up], x, y - 36, "title");
        drawLabel(panel, [down], x, y + 46, "title");

        this.#group = draw(panel, "g", {
            class: "control",
            role: "switch",
            tabindex: 0,
            "aria-label": `${name}: ${down}`,
        });
        draw(this.#group, "rect", {
            x: x - 26,
            y: y - 50,
            width: 52,
            height: 100,
            class: "target",
        });
        this.#image = drawImage(this.#group, "toggle-up.gif", x, y, 33, 60);

        this.#group.addEventListener("pointerenter", () => this.#explain());
        this.#group.addEventListener("focus", () => this.#explain());
        onUse(this.#group, () => {
            this.turnTo(this.#value === up ? down : up);
            this.#explain();
        });
        this.#show();
    }

    get value(): string {
        return this.#value;
    }

    turnTo(value: string): void {
        this.#value = value;
        this.#show();
        this.#options.onFlip(value);
    }

    #show(): void {
        const { up, down } = this.#options;

        this.#image.setAttribute(
            "href",
            `images/toggle-${this.#value === up ? "up" : "down"}.gif`,
        );
        this.#group.setAttribute("aria-checked", String(this.#value === down));
    }

    #explain(): void {
        const { name, about, explain } = this.#options;

        explain(`${name} is on ${this.#value}. ${about(this.#value)}`);
    }
}

/** A lamp. */
export class Lamp {
    #on: SVGImageElement;

    constructor(
        panel: SVGElement,
        x: number,
        y: number,
        name: string,
        about: string,
        explain: Explain,
    ) {
        const group = draw(panel, "g", { class: "lamp" });

        drawImage(group, "lamp-off.gif", x, y, 25, 24);
        this.#on = drawImage(group, "lamp-on.gif", x, y, 25, 24);
        this.lit = false;
        group.addEventListener("pointerenter", () => explain(`${name} lamp. ${about}`));
    }

    set lit(on: boolean) {
        this.#on.style.visibility = on ? "visible" : "hidden";
    }
}
