<script setup lang="ts">
import type { Environment } from "../../types/sidebar";

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const emit = defineEmits<{
  (e: "select-env", id: string): void;
  (e: "add-variable", envId: string): void;
  (
    e: "update-variable",
    envId: string,
    varId: string,
    key: string,
    val: string,
    enabled: boolean,
  ): void;
}>();
</script>

<template>
  <div class="panel-container">
    <div class="panel-header">
      <span class="panel-title">Variáveis de Ambiente</span>
    </div>

    <!-- Seletor de Ambiente -->
    <div class="selector-box">
      <select
        :value="activeEnvId"
        class="select-input"
        @change="emit('select-env', ($event.target as HTMLSelectElement).value)"
      >
        <option value="">Nenhum (Global)</option>
        <option v-for="env in environments" :key="env.id" :value="env.id">
          {{ env.name }}
        </option>
      </select>
    </div>

    <!-- Tabela de Variáveis do Ambiente Selecionado -->
    <div class="panel-list">
      <template
        v-for="env in environments.filter((e) => e.id === activeEnvId)"
        :key="env.id"
      >
        <div class="vars-header">
          <span>VARIÁVEL</span>
          <span>VALOR</span>
        </div>

        <div v-for="v in env.variables" :key="v.id" class="var-row">
          <input
            type="checkbox"
            :checked="v.enabled"
            @change="
              emit(
                'update-variable',
                env.id,
                v.id,
                v.key,
                v.value,
                ($event.target as HTMLInputElement).checked,
              )
            "
          />
          <input
            type="text"
            placeholder="{{key}}"
            :value="v.key"
            class="var-input"
            @input="
              emit(
                'update-variable',
                env.id,
                v.id,
                ($event.target as HTMLInputElement).value,
                v.value,
                v.enabled,
              )
            "
          />
          <input
            type="text"
            placeholder="valor"
            :value="v.value"
            class="var-input"
            @input="
              emit(
                'update-variable',
                env.id,
                v.id,
                v.key,
                ($event.target as HTMLInputElement).value,
                v.enabled,
              )
            "
          />
        </div>

        <button class="add-var-btn" @click="emit('add-variable', env.id)">
          + Adicionar Variável
        </button>
      </template>

      <div v-if="!activeEnvId" class="empty-state">
        Selecione um ambiente acima para gerenciar variáveis como
        <code v-pre>{{ baseUrl }}</code
        >.
      </div>
    </div>
  </div>
</template>

<style scoped>
.panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
}

.panel-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
}

.selector-box {
  padding: 8px 10px;
}

.select-input {
  width: 100%;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
}

.panel-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vars-header {
  display: grid;
  grid-template-columns: 20px 1fr 1fr;
  gap: 6px;
  font-size: 10px;
  font-weight: bold;
  color: var(--text-muted);
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border-color);
}

.var-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.var-input {
  flex: 1;
  min-width: 0;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 4px 6px;
  border-radius: 4px;
  font-size: 11px;
}

.add-var-btn {
  background: transparent;
  border: 1px dashed var(--border-color);
  color: var(--text-muted);
  font-size: 11px;
  padding: 6px;
  border-radius: 4px;
  cursor: pointer;
  margin-top: 6px;
}

.add-var-btn:hover {
  border-color: #0e639c;
  color: var(--text-main);
}

.empty-state {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}
</style>
