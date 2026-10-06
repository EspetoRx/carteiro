<script setup lang="ts">
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

type ResizeDirection =
  | "East"
  | "North"
  | "NorthEast"
  | "NorthWest"
  | "South"
  | "SouthEast"
  | "SouthWest"
  | "West";

async function startResize(event: PointerEvent, direction: ResizeDirection) {
  if (event.button !== 0 || !isTauri()) return;

  event.preventDefault();
  try {
    const appWindow = getCurrentWindow();
    if (await appWindow.isMaximized()) return;
    await appWindow.startResizeDragging(direction);
  } catch (error) {
    console.error("Unable to resize the application window.", error);
  }
}
</script>

<template>
  <div class="window-resize-handles" aria-hidden="true">
    <div
      class="resize-handle resize-handle--north"
      @pointerdown="startResize($event, 'North')"
    ></div>
    <div
      class="resize-handle resize-handle--south"
      @pointerdown="startResize($event, 'South')"
    ></div>
    <div
      class="resize-handle resize-handle--east"
      @pointerdown="startResize($event, 'East')"
    ></div>
    <div
      class="resize-handle resize-handle--west"
      @pointerdown="startResize($event, 'West')"
    ></div>
    <div
      class="resize-handle resize-handle--north-east"
      @pointerdown="startResize($event, 'NorthEast')"
    ></div>
    <div
      class="resize-handle resize-handle--north-west"
      @pointerdown="startResize($event, 'NorthWest')"
    ></div>
    <div
      class="resize-handle resize-handle--south-east"
      @pointerdown="startResize($event, 'SouthEast')"
    ></div>
    <div
      class="resize-handle resize-handle--south-west"
      @pointerdown="startResize($event, 'SouthWest')"
    ></div>
  </div>
</template>

<style scoped>
.window-resize-handles {
  position: fixed;
  z-index: 10000;
  inset: 0;
  pointer-events: none;
}

.resize-handle {
  position: absolute;
  pointer-events: auto;
}

.resize-handle--north,
.resize-handle--south {
  right: 8px;
  left: 8px;
  height: 5px;
}

.resize-handle--north {
  top: 0;
  cursor: ns-resize;
}

.resize-handle--south {
  bottom: 0;
  cursor: ns-resize;
}

.resize-handle--east,
.resize-handle--west {
  top: 8px;
  bottom: 8px;
  width: 5px;
}

.resize-handle--east {
  right: 0;
  cursor: ew-resize;
}

.resize-handle--west {
  left: 0;
  cursor: ew-resize;
}

.resize-handle--north-east,
.resize-handle--north-west,
.resize-handle--south-east,
.resize-handle--south-west {
  width: 10px;
  height: 10px;
}

.resize-handle--north-east {
  top: 0;
  right: 0;
  cursor: nesw-resize;
}

.resize-handle--north-west {
  top: 0;
  left: 0;
  cursor: nwse-resize;
}

.resize-handle--south-east {
  right: 0;
  bottom: 0;
  cursor: nwse-resize;
}

.resize-handle--south-west {
  bottom: 0;
  left: 0;
  cursor: nesw-resize;
}
</style>
