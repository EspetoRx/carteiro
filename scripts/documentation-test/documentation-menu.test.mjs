import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { createDOMAdapter } from "./dom.mjs";
import { createMacDocumentationAdapter } from "./macos.mjs";
import { exerciseDocumentation } from "./scenario.mjs";
import { exerciseSearch, selectSearchWords } from "./search.mjs";
import { exerciseDownloadables } from "./downloadables.mjs";
import { createDownloadablesAdapter, downloadablesAction, downloadablesActionForTarget } from "./downloadables-adapter.mjs";

const options = { target: "both", topics: 5, words: selectSearchWords(), action: "random" };
for (const arg of process.argv.slice(2)) {
  const match = /^--(target|topics|search-for-words|downloadables-action)=(.+)$/.exec(arg);
  if (!match) throw new Error(`Unknown option: ${arg}. Use --target=both|web|desktop, --topics=N, --search-for-words=N|term,term, --downloadables-action=random|download|open|both.`);
  const [, key, value] = match;
  if (key === "downloadables-action") {
    options.action = downloadablesAction(value);
  } else if (key === "search-for-words") {
    options.words = selectSearchWords(value);
  } else if (key === "target") {
    if (!["both", "web", "desktop"].includes(value)) throw new Error(`Invalid target: ${value}`);
    options.target = value;
  } else {
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
      throw new Error("--topics must be a positive safe integer.");
    }
    options.topics = Number(value);
  }
}

for (const target of options.target === "both" ? ["web", "desktop"] : [options.target]) {
  const runtime = await (target === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    const adapter = runtime.appleScript
      ? createMacDocumentationAdapter(runtime)
      : createDOMAdapter(runtime);
    const log = text => console.log(`[${target}] ${text}`);
    const downloads = createDownloadablesAdapter(runtime);
    const action = downloadablesActionForTarget(options.action, target);
    if (action !== options.action) log("Windows desktop skips native save dialogs and uses Open copy; save-dialog coverage is available on Linux, macOS and the web.");
    const checkDownloads = () => exerciseDownloadables(downloads, { action, log });
    await exerciseDocumentation(adapter, options.topics, log, checkDownloads);
    await exerciseSearch(adapter, options.words, log, checkDownloads);
    await checkDownloads();
    console.log(`[${target}] PASS: documentation opened in a new DOC tab; ${options.topics} random topics verified.`);
  } finally {
    await runtime.dispose();
  }
}
