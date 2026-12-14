/** Change the text only if it is different, so that text a visitor has selected stays so. */
export function setText(element: Element, text: string): void {
    if (element.textContent !== text) {
        element.textContent = text;
    }
}
