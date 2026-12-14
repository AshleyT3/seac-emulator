/** How the page types what the teletype prints. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { Typist } from "../src/page/typist.ts";
import { Teletype } from "../src/teletype.ts";
import { Word } from "../src/word.ts";

function typistFor(teletype: Teletype): { typist: Typist; sounds: string[] } {
    const sounds: string[] = [];
    const typist = new Typist(teletype.paper, {
        type: (character) => sounds.push(character),
        returnCarriage: () => sounds.push("return"),
    });
    return { typist, sounds };
}

/** Let time go by, as the screen is drawn 100 times a second. */
function run(typist: Typist, from: number, milliseconds: number): void {
    for (let now = from; now < from + milliseconds; now += 10) {
        typist.tick(now);
    }
}

test("a word takes two seconds to type, with a sound for each character", () => {
    const teletype = new Teletype();
    const { typist, sounds } = typistFor(teletype);
    teletype.write(Word.parse("ABC-"));
    teletype.write(Word.parse("5"));
    assert.equal(typist.busy, true);

    run(typist, 0, 2000);
    assert.equal(typist.typed, "00000000ABC-");
    assert.equal(typist.busy, true);

    run(typist, 2000, 2000);
    assert.equal(typist.typed, "00000000ABC-\n00000000005 ");
    assert.equal(typist.busy, false);
    assert.equal(sounds.join(""), "00000000ABC-return00000000005 ");
});

test("instant printing is silent, and SEAC does not wait for it", () => {
    const teletype = new Teletype();
    const { typist, sounds } = typistFor(teletype);
    teletype.columns = 2;
    typist.instant = true;

    teletype.write(Word.parse("1"));
    typist.tick(0);
    teletype.write(Word.parse("2"));
    assert.equal(typist.busy, false);
    typist.tick(10);
    assert.equal(typist.typed, "00000000001  00000000002 ");
    assert.deepEqual(sounds, []);
});

test("after the paper is torn off, typing starts at the top again", () => {
    const teletype = new Teletype();
    const { typist } = typistFor(teletype);
    teletype.write(Word.parse("1"));
    run(typist, 0, 500);

    teletype.paper.length = 0;
    teletype.reset();
    typist.startOver();
    assert.equal(typist.busy, false);

    teletype.write(Word.parse("2"));
    typist.finish();
    assert.equal(typist.typed, "00000000002 ");
});
