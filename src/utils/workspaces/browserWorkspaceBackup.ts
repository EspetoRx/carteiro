import { ref } from "vue";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../../composables/app/useAppAlerts";
import type { Workspace } from "../../types/workspaces/workspace";

export interface WorkspaceBackup {
  savedAt: string;
  workspaces: Workspace[];
}

export const browserWorkspaceStorage = {
  localError: ref(""),
  backupError: ref(""),
  savedAt: ref(""),
};

export function workspaceRecoveryCopy(source: Workspace): Workspace {
  const copy: Workspace = JSON.parse(JSON.stringify(source));
  const requestIds = new Map(copy.requests.map((request) =>
    [request.id, `req-${crypto.randomUUID()}`],
  ));
  copy.requests.forEach((request) => { request.id = requestIds.get(request.id)!; });
  copy.flows?.forEach((flow) => {
    flow.id = `flow-${crypto.randomUUID()}`;
    const stepIds = new Map(flow.steps.map((step) =>
      [step.id, `step-${crypto.randomUUID()}`],
    ));
    flow.steps.forEach((step) => {
      step.id = stepIds.get(step.id)!;
      step.requestId = requestIds.get(step.requestId) ?? step.requestId;
    });
    for (const run of [flow.lastRun, flow.previousRun]) {
      if (!run) continue;
      run.flowId = flow.id;
      if (run.currentStepId) {
        run.currentStepId = stepIds.get(run.currentStepId) ?? run.currentStepId;
      }
      run.results.forEach((result) => {
        result.stepId = stepIds.get(result.stepId) ?? result.stepId;
        result.requestId = requestIds.get(result.requestId) ?? result.requestId;
      });
    }
  });
  return copy;
}

export function isWorkspaceCollection(value: unknown): value is Workspace[] {
  return Array.isArray(value) && value.length > 0 && value.every((workspace) =>
    workspace && typeof workspace.id === "string" &&
    typeof workspace.name === "string" && workspace.name.trim() &&
    Array.isArray(workspace.folders) && Array.isArray(workspace.requests) &&
    Array.isArray(workspace.environments) &&
    (workspace.flows === undefined || Array.isArray(workspace.flows)),
  );
}

let database: Promise<IDBDatabase> | undefined;
let queue: Promise<void> | undefined;
let pending: WorkspaceBackup | undefined;
let sessionStarted = false;

function openDatabase() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open("carteiro-workspace-backups", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("snapshots");
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => {
        request.result.close();
        database = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => {
      database = undefined;
      reject(request.error);
    };
    request.onblocked = () => {
      blocked = true;
      database = undefined;
      reject(new Error("IndexedDB is blocked by another Carteiro tab."));
    };
  }).catch((error: unknown) => {
    database = undefined;
    throw error;
  });
}

export function saveBrowserWorkspaceBackup(workspaces: Workspace[]) {
  // Vue proxies cannot be structured-cloned by IndexedDB.
  const snapshot: WorkspaceBackup = {
    savedAt: new Date().toISOString(),
    workspaces: JSON.parse(JSON.stringify(workspaces)),
  };
  pending = snapshot;
  return queue ??= drainBackups();
}

async function drainBackups() {
  while (pending) {
    const snapshot = pending;
    pending = undefined;
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction("snapshots", "readwrite");
        const store = transaction.objectStore("snapshots");
        if (!sessionStarted) {
          const previous = store.get("latest");
          previous.onsuccess = () => {
            if (previous.result) store.put(previous.result, "previous");
          };
        }
        store.put(snapshot, "latest");
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
        transaction.onerror = () => reject(transaction.error);
      });
      sessionStarted = true;
      browserWorkspaceStorage.savedAt.value = snapshot.savedAt;
      browserWorkspaceStorage.backupError.value = "";
    } catch (error) {
      console.error("Unable to save browser workspace recovery copy:", error);
      const detail = error instanceof Error ? error.message : String(error);
      if (browserWorkspaceStorage.backupError.value !== detail) {
        showAppAlert(useI18n().t("webWorkspace.backupError", { error: detail }));
      }
      browserWorkspaceStorage.backupError.value = detail;
    }
  }
  queue = undefined;
}

export async function loadBrowserWorkspaceBackups(): Promise<WorkspaceBackup[]> {
  await queue;
  const db = await openDatabase();
  const values = await new Promise<unknown[]>((resolve, reject) => {
    const request = db.transaction("snapshots").objectStore("snapshots").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return values.map((value) => {
    if (!value || typeof value !== "object" ||
      !("savedAt" in value) || typeof value.savedAt !== "string" ||
      !Number.isFinite(Date.parse(value.savedAt)) ||
      !("workspaces" in value) || !isWorkspaceCollection(value.workspaces)) {
      throw new Error("Invalid workspace recovery copy.");
    }
    return { savedAt: value.savedAt, workspaces: value.workspaces };
  }).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
