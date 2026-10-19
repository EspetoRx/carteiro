import { createDesktop } from "../about-test/about.test.mjs";
import { exerciseTabBarRegression } from "./tab-bar.mjs";

console.log(`[desktop] Starting visible TabBar regression on ${process.platform}`);
const runtime = await createDesktop({ isolated: true });
try {
  await exerciseTabBarRegression(
    runtime,
    text => console.log(`[desktop] ${text}`),
  );
  console.log("[desktop] PASS TabBar regression completed in the native application");
} finally {
  await runtime.dispose();
}
