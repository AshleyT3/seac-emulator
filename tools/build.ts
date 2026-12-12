/**
 * Make the website, in dist/: the page from site/, the programs, and the JavaScript.
 *
 * Browsers cannot run TypeScript, so the types are erased and the result is tidied.
 * Nothing is bundled, renamed or squeezed, so each script in dist/ still reads like the
 * one in src/.
 */

import {
    cpSync,
    globSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import * as prettier from "prettier";
import eraseTypes from "ts-blank-space";

const config = JSON.parse(readFileSync(".prettierrc.json", "utf8"));

rmSync("dist", { recursive: true, force: true });
cpSync("site", "dist", { recursive: true });
cpSync("programs", "dist/programs", { recursive: true });

const sources = globSync("**/*.ts", { cwd: "src" });

for (const file of sources) {
    const typescript = readFileSync(`src/${file}`, "utf8");

    const erased = eraseTypes(typescript, (node) => {
        throw new Error(`${file}: cannot simply erase "${node.getText()}"`);
    });
    const javascript = erased.replace(/(from\s+"\.[^"]+)\.ts"/g, '$1.js"');

    const output = `dist/${file.replace(/\.ts$/, ".js")}`;
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(
        output,
        await prettier.format(javascript, { ...config, parser: "babel" }),
    );
}

console.log(`Built the page and ${sources.length} scripts in dist/`);
