import { createHash } from "node:crypto";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const id = createHash("sha256").update(root).digest("hex").slice(0, 20);
const endpoint = process.platform === "win32"
  ? `\\\\.\\pipe\\carteiro-vite-${id}`
  : path.join(os.tmpdir(), `carteiro-vite-${id}.sock`);

async function stop() {
  await new Promise((resolve, reject) => {
    const socket = net.createConnection(endpoint);
    socket.setTimeout(10_000, () => {
      socket.destroy(new Error("Timed out stopping the Carteiro Vite server."));
    });
    socket.on("connect", () => socket.write("stop\n"));
    let response = "";
    socket.on("data", (chunk) => { response += chunk; });
    socket.on("error", reject);
    socket.on("end", () => {
      if (response === "stopped\n") resolve();
      else reject(new Error("The Carteiro Vite server did not confirm shutdown."));
    });
  });
  console.log("Carteiro Vite server stopped.");
}

async function start() {
  console.log("CARTEIRO_VITE_STARTING");
  const vite = await createServer({ root });
  const control = net.createServer((socket) => {
    socket.setEncoding("utf8");
    let command = "";
    socket.on("error", (error) => console.error("Vite control connection:", error));
    socket.on("data", (chunk) => {
      command += chunk;
      if (command === "stop\n") {
        shutdown().then(
          () => socket.end("stopped\n"),
          (error) => {
            console.error("Unable to stop Vite:", error);
            process.exitCode = 1;
            socket.end("failed\n");
          },
        );
      } else if (command.includes("\n") || command.length > 32) {
        socket.end("invalid command\n");
      }
    });
  });
  let closing;
  function shutdown() {
    closing ??= (async () => {
      control.close();
      await vite.close();
    })();
    return closing;
  }

  try {
    await new Promise((resolve, reject) => {
      control.once("error", reject);
      control.listen(endpoint, resolve);
    });
    await vite.listen();
  } catch (error) {
    await shutdown();
    throw error;
  }
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      shutdown().catch((error) => {
        console.error("Unable to stop Vite:", error);
        process.exitCode = 1;
      });
    });
  }
  vite.printUrls();
  console.log("CARTEIRO_VITE_READY");
}

try {
  if (process.argv[2] === "start") await start();
  else if (process.argv[2] === "stop") await stop();
  else throw new Error("Usage: node scripts/vscode-vite.mjs <start|stop>");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
