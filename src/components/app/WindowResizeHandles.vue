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

<style scoped src="../../styles/app/window-resize-handles.css"></style>
