/**
 * Make the JavaScript that browsers run, in dist/.
 *
 * The types are erased and the result is tidied. Nothing is bundled, renamed or
 * squeezed, so each file in dist/ still reads like the one in src/.
 */

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as prettier from "prettier";
import eraseTypes from "ts-blank-space";

const config = JSON.parse(readFileSync(".prettierrc.json", "utf8"));

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");

for (const file of readdirSync("src").filter((name) => name.endsWith(".ts"))) {
    const typescript = readFileSync(`src/${file}`, "utf8");

    const erased = eraseTypes(typescript, (node) => {
        throw new Error(`${file}: cannot simply erase "${node.getText()}"`);
    });
    const javascript = erased.replace(/(from\s+"\.\/[^"]+)\.ts"/g, '$1.js"');

    writeFileSync(
        `dist/${file.replace(/\.ts$/, ".js")}`,
        await prettier.format(javascript, { ...config, parser: "babel" }),
    );
    console.log(`dist/${file.replace(/\.ts$/, ".js")}`);
}
