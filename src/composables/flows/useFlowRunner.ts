import { useFlowStepRunner } from "./runner/useFlowStepRunner";
/* src/composables/flows/useFlowRunner.ts */
import { computed, ref } from "vue";
import type { Flow, FlowRun } from "../../types/flows/flow";
import type { Workspace } from "../../types/workspaces/workspace";

// 1. Variáveis globais (fora da função) para garantir instância única em toda a aplicação
const activeRun = ref<FlowRun | null>(null);
const isPaused = ref(false);
const isStopped = ref(false);
let continueRun: (() => void) | undefined;

const isRunning = computed(
  () =>
    activeRun.value?.status === "running" ||
    activeRun.value?.status === "paused",
);

function wait(milliseconds: number) {
  return new Promise<void>((resolve) =>
    window.setTimeout(resolve, milliseconds),
  );
}

export function useFlowRunner() {
  const { runStep } = useFlowStepRunner();


  async function waitForResume() {
    while (isPaused.value && !isStopped.value) {
      await new Promise<void>((resolve) => {
        continueRun = resolve;
      });
    }
  }

  async function waitForDelay(milliseconds: number) {
    let remaining = milliseconds;
    while (remaining > 0 && !isStopped.value) {
      await waitForResume();
      if (isStopped.value) return;

      const interval = Math.min(remaining, 100);
      await wait(interval);
      remaining -= interval;
    }
  }

  async function runFlow(flow: Flow, workspace: Workspace) {
    if (isRunning.value) return;
    if (flow.lastRun?.results.length) flow.previousRun = JSON.parse(JSON.stringify(flow.lastRun));
    activeRun.value = {
      flowId: flow.id,
      runId: `flow-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      status: "running",
      results: [],
    };
    flow.lastRun = activeRun.value;
    isPaused.value = false;
    isStopped.value = false;

    for (let stepIndex = 0;stepIndex < flow.steps.length;stepIndex++) {
      if (isStopped.value) break;
      await waitForResume();
      if (isStopped.value) break;

      const step = flow.steps[stepIndex];
      activeRun.value.currentStepId = step.id;

      const configuredRepeat = Number(step.repeat);
      const repeatCount = Number.isFinite(configuredRepeat)
        ? Math.max(1, Math.floor(configuredRepeat))
        : 1;
      const configuredDelay = Number(step.delayMs);
      const delayMs = Number.isFinite(configuredDelay)
        ? Math.max(0, configuredDelay)
        : 0;

      for (let r = 0;r < repeatCount;r++) {
        if (isStopped.value) break;
        await waitForResume();
        if (isStopped.value) break;

        if (delayMs > 0) {
          await waitForDelay(delayMs);
        }
        if (isStopped.value) break;

        activeRun.value.results.push(await runStep(step, workspace, flow));
        flow.lastRun = { ...activeRun.value };

        const isLastStep = stepIndex === flow.steps.length - 1;
        const isLastRepeat = r === repeatCount - 1;

        if (flow.globalDelayMs > 0 && !(isLastStep && isLastRepeat)) {
          await waitForDelay(flow.globalDelayMs);
        }
      }
    }

    if (activeRun.value) {
      activeRun.value.currentStepId = undefined;
      activeRun.value.status = isStopped.value ? "stopped" : "completed";
      flow.lastRun = { ...activeRun.value };
    }
  }

  function pauseOrResume() {
    if (!activeRun.value || !isRunning.value) return;
    isPaused.value = !isPaused.value;
    activeRun.value.status = isPaused.value ? "paused" : "running";
    if (!isPaused.value) continueRun?.();
  }

  function stop() {
    isStopped.value = true;
    isPaused.value = false;
    continueRun?.();
  }

  function setRun(run: FlowRun | null) {
    activeRun.value = run;
  }

  return {
    activeRun,
    isRunning,
    runFlow,
    pauseOrResume,
    stop,
    setRun,
  };
}
