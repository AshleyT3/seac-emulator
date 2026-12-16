# eSEAC

An emulator of SEAC, the Standards Eastern Automatic Computer. SEAC ran at the National
Bureau of Standards from 1950 to 1964. It was the first fully operational stored-program
computer in the United States.

It runs in a web browser, with SEAC's control panel, teletype and a few programs. So far it runs
four-address programs. Three-address mode is next.

📺 Video: [Run a 1950 Computer in Your Browser: SEAC and a 1954 Program That Learns](https://www.youtube.com/watch?v=k0zYXMqRMOk)

## Try it

You need [Node.js](https://nodejs.org) 24 or later.

    npm install
    npm start

Then open <http://localhost:8000> and press "Set it up for me".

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

## The programs

These programs in `programs/` were written at the National Bureau of Standards as government
work, so they are in the public domain. The top of each file says where it came from:

| File | From |
|---|---|
| `kirsch-ai.txt`, `kirsch-ai-1954-opponent.txt` | Russell A. Kirsch's coin toss program and his opponent for it, 1954-1956 |
| `triangular-numbers.txt` | The example routine in "Instructions", by Ira C. Diehm, in the Bureau's lecture notes on SEAC |
| `decimal-and-binary.txt` | Two library routines by Frances R. Froberger, 1952 |
| `square-root.txt` | Three library routines by J. H. Levin and Lambert S. Joel, 1952 and 1953 |

The comments, the steps, and any loaders or cells marked as added were written for eSEAC, and so
was `kirsch-ai-starting-values.txt`.

## License

Apache License 2.0: see LICENSE. NOTICE lists the files under other terms.

## History

The first SEAC Emulator was a Java applet, written from 2007 to 2015. Browsers no longer run
applets, so this version was written from scratch in 2026.

Some things came along from the applet: the pictures of the knobs, buttons, switches and lamps,
two of the programs (Triangular Numbers and Kirsch's coin toss game), and the idea of building the
emulator in the same parts as SEAC, joined by a bus.

The applet's code is kept here: [the eSEAC applet, 2007-2015](https://github.com/AshleyT3/EseacApplet).