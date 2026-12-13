# eSEAC

An emulator of SEAC, the Standards Eastern Automatic Computer. SEAC ran at the National
Bureau of Standards from 1950 to 1964. It was the first fully operational stored-program
computer in the United States.

It runs in a web browser, with SEAC's control panel, teletype and a few programs. So far it runs
four-address programs. Three-address mode is next.

## Try it

You need [Node.js](https://nodejs.org) 24 or later.

    npm install
    npm start

Then open <http://localhost:8000> and follow "Run your first program".

`npm start` first makes the website in `dist/`. It only removes the TypeScript types, so the
scripts there read the same as the ones in `src/`.

Two other commands:

    npm test
    npm run program -- programs/triangular-numbers.txt

The second one runs a program without the control panel.

## Where things are

Start with [seac.ts](src/seac.ts), then [bus.ts](src/bus.ts). Each part of SEAC has its own
file, and the parts only reach each other through the bus, as they did in the real machine.

| File in `src/` | Part of SEAC |
|---|---|
| `bus.ts` | The bus, and the four phases of every instruction |
| `control-unit.ts` | Brings in instructions and counts the phases |
| `address-selector.ts` | Chooses the cell to use in each phase |
| `manual-control.ts` | What the control panel's switches and buttons do |
| `automonitor.ts` | Prints each step, to help find mistakes |
| `arithmetic-unit.ts` | Arithmetic, logic and comparisons |
| `acoustic-memory.ts` | Cells 000 to 1FF, in tanks of mercury |
| `electrostatic-memory.ts` | Cells 200 to 3FF, in cathode-ray tubes |
| `input-output.ts` | Moves words between memory and the unit in use |
| `selection-circuits.ts` | Chooses that unit: teletype, wire or tape |
| `teletype.ts`, `input-output-devices.ts` | The units |
| `word.ts`, `instruction.ts` | A word, and a word read as an instruction |
| `assembler.ts` | Turns program text into words. SEAC had nothing like it |
| `timing.ts` | How long each operation took |
| `describe.ts` | Says in plain words what an instruction does |

The page is in `site/`, and its scripts are in `src/page/`. Start with
[main.ts](src/page/main.ts), then [control-panel.ts](src/page/control-panel.ts). The page only
watches the machine and works its switches. The machine does not know there is a page.
