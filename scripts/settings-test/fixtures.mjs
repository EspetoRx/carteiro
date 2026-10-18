import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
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
    await promisify(execFile)("openssl", [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
      "-subj", "/CN=client.example.test/O=Carteiro Test Only",
      "-keyout", files.key, "-out", files.client,
    ], { timeout: 20_000 });
    return { ...files, dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}
