import { createDesktop, createWeb } from "../about-test/about.test.mjs";
import { exerciseCollectionDragDrop } from "./collections-drag-drop.mjs";

const targets = [];
for (const arg of process.argv.slice(2)) {
  const match = /^--target=(web|desktop|both)$/.exec(arg);
  if (!match) throw new Error(`Unknown argument: ${arg}. Use --target=web|desktop|both.`);
  if (targets.length) throw new Error("Specify --target only once.");
  if (match[1] === "both") targets.push("web", "desktop");
  else targets.push(match[1]);
}
if (!targets.length) targets.push("both");

for (const target of targets.flatMap(value => value === "both" ? ["web", "desktop"] : [value])) {
  console.log(`\n[${target}] Starting collection drag-and-drop visual test`);
  const runtime = await (target === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    await exerciseCollectionDragDrop(runtime, text => console.log(`[${target}] ${text}`));
  } finally {
    await runtime.dispose();
  }
}
