import { createDesktop } from "../about-test/about.test.mjs";
import { exerciseDesktopCollectionTests } from "./collections-desktop.mjs";

const runtime = await createDesktop({ isolated: true });
try {
  await exerciseDesktopCollectionTests(runtime, text => console.log(`[desktop] ${text}`));
} finally {
  await runtime.dispose();
}
