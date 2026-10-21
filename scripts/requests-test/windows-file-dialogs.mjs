import { createDesktop } from "../about-test/about.test.mjs";
import { exerciseWindowsRequestFileDialogs } from "../regression-test/platforms/windows/request-file-dialogs.mjs";

if (process.platform !== "win32") {
  throw new Error("The isolated native request file-dialog test is Windows-only.");
}

const runtime = await createDesktop({ isolated: true });
try {
  await exerciseWindowsRequestFileDialogs(runtime, message => console.log(message));
} finally {
  await runtime.dispose();
}
