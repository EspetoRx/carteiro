import { computed, ref, watch, onBeforeUnmount } from "vue";
import type { Flow, FlowStep } from "../../../types/flows/flow";
import type { Workspace, SavedRequest, Folder } from "../../../types/workspaces/workspace";

export type FlowRequest = SavedRequest & { folderPath?: string };

export function useFlowSteps(
  options: { flow: Flow; workspace: Workspace; availableRequests: FlowRequest[] },
  update: (steps: FlowStep[]) => void,
) {
  const draggableSteps = ref<FlowStep[]>([]);
  const isDragging = ref(false);
  watch(
    () => options.flow,
    (newFlow) => {
      if (newFlow) {
        draggableSteps.value = newFlow.steps
          ? newFlow.steps.map((step) => ({
              ...step,
              delayMs: Number.isFinite(Number(step.delayMs))
                ? Math.max(0, Number(step.delayMs))
                : 0,
              repeat: Number.isFinite(Number(step.repeat))
                ? Math.max(1, Math.floor(Number(step.repeat)))
                : 1,
              postRequestScript: step.postRequestScript || "",
            }))
          : [];
      }
    },
    { immediate: true, deep: true },
  );
  function handleDragStart() {
    isDragging.value = true;
  }

  function handleDragEnd() {
    isDragging.value = false;
    document.body.classList.remove("flows-dragging");
    updateStepControls();
  }

  onBeforeUnmount(() => document.body.classList.remove("flows-dragging"));

  const enhancedAvailableRequests = computed(() => {
    const ws = options.workspace;
    if (!ws || !ws.folders || !ws.requests) return options.availableRequests;

    const folderMap = new Map<string, Folder>();
    ws.folders.forEach((f) => folderMap.set(f.id, f));

    function getFolderPath(folderId: string | null | undefined): string {
      if (!folderId) return "";
      const folder = folderMap.get(folderId);
      if (!folder) return "";

      const parentPath = getFolderPath(folder.parentId);
      return parentPath ? `${parentPath}/${folder.name}` : folder.name;
    }

    return options.availableRequests.map((req) => {
      const rawPath = getFolderPath(req.folderId);
      const formattedPath = rawPath ? `/${rawPath}/${req.name}` : `/${req.name}`;

      return {
        ...req,
        folderPath: formattedPath,
      };
    });
  });

  function handleRequestChange(step: FlowStep) {
    const selectedReq = options.availableRequests.find(
      (r) => r.id === step.requestId,
    );

    if (selectedReq) {
      if (
        selectedReq.preRequestScript &&
        (!step.preRequestScript || step.preRequestScript.trim() === "")
      ) {
        step.preRequestScript = selectedReq.preRequestScript;
      }
      if (
        selectedReq.testScript &&
        (!step.testScript || step.testScript.trim() === "")
      ) {
        step.testScript = selectedReq.testScript;
      }
      if (
        selectedReq.postRequestScript &&
        (!step.postRequestScript || step.postRequestScript.trim() === "")
      ) {
        step.postRequestScript = selectedReq.postRequestScript;
      }
    }
    updateStepControls();
  }

  function updateStepControls() {
    update([...draggableSteps.value]);
  }

  function normalizeStepControls(step: FlowStep) {
    const delay = Number(step.delayMs);
    step.delayMs = Number.isFinite(delay) ? Math.max(0, delay) : 0;
    const repeat = Number(step.repeat);
    step.repeat = Number.isFinite(repeat) ? Math.max(1, Math.floor(repeat)) : 1;
    updateStepControls();
  }

  function addStep() {
    const firstReq = options.availableRequests[0];
    const newStep: FlowStep = {
      id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      requestId: firstReq?.id || "",
      delayMs: 0,
      preRequestScript: firstReq?.preRequestScript || "",
      testScript: firstReq?.testScript || "",
      postRequestScript: firstReq?.postRequestScript || "",
      repeat: 1,
    };
    draggableSteps.value.push(newStep);
    updateStepControls();
  }

  function removeStep(index: number) {
    draggableSteps.value.splice(index, 1);
    updateStepControls();
  }

  function duplicateStep(index: number) {
    const original = draggableSteps.value[index];
    if (!original) return;

    const duplicated: FlowStep = {
      ...original,
      id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    };

    draggableSteps.value.splice(index + 1, 0, duplicated);
    updateStepControls();
  }
  return {
    draggableSteps, isDragging, enhancedAvailableRequests, handleDragStart, handleDragEnd,
    handleRequestChange, updateStepControls, normalizeStepControls, addStep, removeStep, duplicateStep,
  };
}
