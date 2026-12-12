/** Small helpers for drawing the control panel. */

const SVG = "http://www.w3.org/2000/svg";

export function draw<K extends keyof SVGElementTagNameMap>(
    parent: SVGElement,
    tag: K,
    attributes: Record<string, string | number>,
    text: string = "",
): SVGElementTagNameMap[K] {
    const element = document.createElementNS(SVG, tag);

    for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, String(value));
    }
    element.textContent = text;
    parent.append(element);
    return element;
}

/** Draw an image with its center at x, y. */
export function drawImage(
    parent: SVGElement,
    file: string,
    x: number,
    y: number,
    width: number,
    height: number,
): SVGImageElement {
    return draw(parent, "image", {
        href: `images/${file}`,
        x: x - width / 2,
        y: y - height / 2,
        width,
        height,
    });
}

/** Draw lines of text, centered on x. The last line sits at y. */
export function drawLabel(
    parent: SVGElement,
    lines: string[],
    x: number,
    y: number,
    className: string = "label",
): void {
    lines.forEach((line, index) => {
        const lineY = y - (lines.length - 1 - index) * 12;
        draw(parent, "text", { x, y: lineY, class: className }, line);
    });
}
