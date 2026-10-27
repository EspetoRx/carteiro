import { createHash } from "node:crypto";
import { lstat, unlink } from "node:fs/promises";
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

function sendControlCommand(command) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(endpoint);
    let response = "";
    let connected = false;
    const finish = (error) => {
      socket.destroy();
      if (error) reject(error);
      else resolve({ connected, response });
    };
    socket.setTimeout(2_000, () => finish(new Error("Timed out communicating with the Carteiro Vite server.")));
    socket.once("connect", () => {
      connected = true;
      socket.write(`${command}\n`);
    });
    socket.on("data", (chunk) => { response += chunk; });
    socket.once("error", (error) => {
      if (connected) finish();
      else finish(error);
    });
    socket.once("end", () => finish());
  });
}

async function removeStaleSocket() {
  if (process.platform === "win32") return false;
  try {
    const details = await lstat(endpoint);
    if (!details.isSocket()) return false;
    await unlink(endpoint);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function listenControl(control) {
  await new Promise((resolve, reject) => {
    const onError = (error) => {
      control.off("listening", onListening);
      reject(error);
    };
    const onListening = () => {
      control.off("error", onError);
      resolve();
    };
    control.once("error", onError);
    control.once("listening", onListening);
    control.listen(endpoint);
  });
}

async function stop() {
  const { connected, response } = await sendControlCommand("stop");
  if (!connected) {
    throw new Error("No Carteiro Vite server is listening. If the socket is stale, remove it and retry.");
  }
  if (response !== "stopped\n") {
    throw new Error("The Carteiro Vite server did not confirm shutdown. It may be an incompatible server; stop its VS Code task and retry.");
  }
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
      } else if (command === "status\n") {
        socket.end("ready\n");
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
    try {
      await listenControl(control);
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
      const existing = await sendControlCommand("status").catch((probeError) => {
        if (probeError.code === "ECONNREFUSED" || probeError.code === "ENOENT") {
          return { connected: false, response: "" };
        }
        throw probeError;
      });
      if (existing.connected) {
        if (existing.response !== "ready\n") {
          throw new Error("Another process is using the Carteiro Vite control socket. Stop its VS Code task with `ui: stop` before restarting.");
        }
        await vite.close();
        console.log("Carteiro Vite server is already running.");
        console.log("CARTEIRO_VITE_READY");
        return;
      }
      if (await removeStaleSocket()) {
        await listenControl(control);
      } else {
        throw new Error("The Carteiro Vite control socket is occupied. Run the `ui: stop` task; if no server is running, remove the stale socket and retry.", { cause: error });
      }
    }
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
