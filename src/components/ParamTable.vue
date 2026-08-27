<script setup lang="ts">
import type { ParamItem } from "../types/http";

const params = defineModel<ParamItem[]>({ default: () => [] });

function addRow() {
  params.value.push({
    id: crypto.randomUUID(),
    key: "",
    value: "",
    enabled: true,
  });
}

function removeRow(index: number) {
  params.value.splice(index, 1);
}
</script>

<template>
  <div class="param-table">
    <div class="table-header">
      <span class="col-check"></span>
      <span class="col-key">KEY</span>
      <span class="col-val">VALUE</span>
      <span class="col-actions"></span>
    </div>

    <div v-for="(item, index) in params" :key="item.id" class="table-row">
      <div class="col-check">
        <input type="checkbox" v-model="item.enabled" />
      </div>
      <div class="col-key">
        <input v-model="item.key" type="text" placeholder="Key" />
      </div>
      <div class="col-val">
        <input v-model="item.value" type="text" placeholder="Value" />
      </div>
      <div class="col-actions">
        <button class="btn-del" @click="removeRow(index)">✕</button>
      </div>
    </div>

    <button class="btn-add" @click="addRow">+ Add Query Param</button>
  </div>
</template>

<style scoped>
.param-table {
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.table-header {
  font-size: 11px;
  color: #888;
  font-weight: 600;
  letter-spacing: 0.5px;
}
/* ...demais estilos permanecem iguais... */
.param-table {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.table-header,
.table-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.table-header {
  font-size: 11px;
  color: #888;
  font-weight: 600;
  padding: 4px 0;
  border-bottom: 1px solid #333;
}
.col-check {
  width: 24px;
  text-align: center;
}
.col-key,
.col-val {
  flex: 1;
}
.col-actions {
  width: 24px;
  text-align: center;
}

.table-row input[type="text"] {
  width: 100%;
  background: #1e1e1e;
  border: 1px solid #3c3c3c;
  color: #ccc;
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 12px;
  box-sizing: border-box;
}
.table-row input[type="text"]:focus {
  outline: 1px solid #0e639c;
}
.btn-del {
  background: transparent;
  border: none;
  color: #777;
  cursor: pointer;
}
.btn-del:hover {
  color: #f48771;
}
.btn-add {
  margin-top: 6px;
  align-self: flex-start;
  background: transparent;
  border: none;
  color: #61afef;
  font-size: 12px;
  cursor: pointer;
}
.btn-add:hover {
  text-decoration: underline;
}
</style>
