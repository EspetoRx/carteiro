import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export async function createCertificateFixtures() {
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-settings-test-"));
  const files = {
    ca: path.join(directory, "isrgrootx1.pem"),
    client: path.join(directory, "client.pem"),
    key: path.join(directory, "client.key"),
  };
  const dispose = () => rm(directory, { recursive: true, force: true });
  try {
    await copyFile(new URL("./fixtures/isrgrootx1.pem", import.meta.url), files.ca);
    await copyFile(files.ca, files.client);
    await writeFile(files.key, "synthetic private key for settings UI tests\n");
    return { ...files, dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}
