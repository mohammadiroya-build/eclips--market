import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const names = ["MockERC20", "ConfidentialFaucet", "MarketFactory", "ConfidentialMarket"];
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const save = (path, data) => writeFile(new URL(`../${path}`, import.meta.url), data);
const ownerTools = new URL("../owner-tools/", import.meta.url);
await mkdir(ownerTools, { recursive: true });
// Remove outputs from older builds before Next.js copies public files.
await Promise.all(["contract.html", "deploy.html"].map((name) =>
  rm(new URL(`../public/${name}`, import.meta.url), { force: true }),
));
const escapeHtml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const escapeScript = (code) => code.replace(/<\/script/gi, "<\\/script");
const comment = (text) => "/*!\n" + text.replaceAll("*/", "* /") + "\n*/\n";
const replace = (template, marker, value) => {
  if (!template.includes(marker)) throw new Error(`Missing template marker: ${marker}`);
  return template.replace(marker, () => value);
};

const artifact = {};
for (const name of names) {
  const { abi, bytecode, deployedBytecode, linkReferences } = JSON.parse(await read(`artifacts/contracts/${name}.sol/${name}.json`));
  if (Object.keys(linkReferences).length || !/^0x[0-9a-f]+$/i.test(bytecode)) throw new Error(`${name} has missing bytecode or link references.`);
  if ((deployedBytecode.length - 2) / 2 > 24576) throw new Error(`${name} exceeds EIP-170.`);
  if ((bytecode.length - 2) / 2 >= 48000) throw new Error(`${name} has insufficient initcode headroom.`);
  artifact[name] = { abi, bytecode };
}

const css = await read("scripts/standalone.css");
let contract = replace(await read("scripts/contract.template.html"), "/* BUILD:STYLES */", css);
contract = replace(contract, "/* BUILD:PRISM_CSS */", await read("node_modules/prismjs/themes/prism-tomorrow.css"));
const prism = comment(await read("node_modules/prismjs/LICENSE")) +
  (await Promise.all(["core", "clike", "solidity"].map((name) => read(`node_modules/prismjs/components/prism-${name}.min.js`)))).join("\n");
contract = replace(contract, "/* BUILD:PRISM */", escapeScript(prism));
const sources = await Promise.all([...names, "DailyQuestions"].map(async (name) => {
  const source = escapeHtml(await read(`contracts/${name}.sol`));
  return `<section class="card"><div class="row"><h2>${name}.sol</h2><button data-copy="${name}">Copy</button></div><pre tabindex="0"><code class="language-solidity" id="${name}">${source}</code></pre></section>`;
}));
contract = replace(contract, "<!-- BUILD:SOURCES -->", sources.join("\n"));
await save("owner-tools/contract.html", contract);
let deployment = replace(await read("scripts/deploy.template.html"), "/* BUILD:STYLES */", css);
deployment = replace(deployment, "/* BUILD:ARTIFACTS */", JSON.stringify(artifact).replaceAll("<", "\\u003c"));
const umd = comment(await read("node_modules/ethers/LICENSE.md")) +
  (await read("node_modules/ethers/dist/ethers.umd.min.js")).replace(/\/\/# sourceMappingURL=.*$/m, "");
deployment = replace(deployment, "/* BUILD:ETHERS */", escapeScript(umd));
await save("owner-tools/deploy.html", deployment);
await save("owner-tools/index.html", deployment);
console.log("Built standalone contract reference and wallet deployer.");
console.log("Browser deploy artifacts SHA-256:", createHash("sha256").update(JSON.stringify(artifact)).digest("hex"));
