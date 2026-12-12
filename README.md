# eSEAC

An emulator of SEAC, the Standards Eastern Automatic Computer. SEAC ran at the National
Bureau of Standards from 1950 to 1964. It was the first fully operational stored-program
computer in the United States.

This is the machine without its control panel, so far. It runs four-address programs.

## Try it

You need [Node.js](https://nodejs.org) 24 or later.

    npm install
    npm start -- programs/triangular-numbers.txt
    npm test

`npm run build` makes the JavaScript for browsers, in `dist/`. It only removes the
TypeScript types, so the files read the same as the ones in `src/`.

## Where things are

Start with [seac.ts](src/seac.ts), then [bus.ts](src/bus.ts). Each part of SEAC has its own
file, and the parts only reach each other through the bus, as they did in the real machine.

| File in `src/` | Part of SEAC |
|---|---|
| `bus.ts` | The bus, and the four phases of every instruction |
| `control-unit.ts` | Brings in instructions and counts the phases |
| `manual-control.ts` | The operator's START, RUN-HALT and HALT PHASE |
| `arithmetic-unit.ts` | Arithmetic, logic and comparisons |
| `acoustic-memory.ts` | Cells 000 to 1FF, in tanks of mercury |
| `electrostatic-memory.ts` | Cells 200 to 3FF, in cathode-ray tubes |
| `input-output.ts` | Connects one unit at a time: teletype, wire or tape |
| `teletype.ts`, `magnetic-drive.ts` | Those units |
| `word.ts`, `instruction.ts` | A word, and a word read as an instruction |
| `assembler.ts` | Turns program text into words. SEAC had nothing like it |
