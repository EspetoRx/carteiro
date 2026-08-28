<script setup lang="ts">
import type { ParamItem } from "../types/http";

const items = defineModel<ParamItem[]>({ default: () => [] });

function addRow() {
  items.value.push({
    id: Date.now().toString(),
    key: "",
    value: "",
    enabled: true,
    show: true,
    isApiKey: false,
  });
}

function removeRow(index: number) {
  items.value.splice(index, 1);
}

function toggleShow(item: ParamItem) {
  item.show = !item.show;
}

// Verifica se o item foi gerado automaticamente pela aba de Auth
function isAuthItem(item: ParamItem): boolean {
  return Boolean(item.isApiKey || item.key.toLowerCase() === "authorization");
}
</script>

<template>
  <div class="param-table">
    <table class="table">
      <thead>
        <tr>
          <th class="col-check"></th>
          <th>Key</th>
          <th>Value</th>
          <th class="col-actions"></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(item, index) in items"
          :key="item.id"
          :class="{ 'auth-row': isAuthItem(item) }"
        >
          <!-- Checkbox desabilitado para itens de Auth -->
          <td class="col-check">
            <input
              type="checkbox"
              v-model="item.enabled"
              :disabled="isAuthItem(item)"
              :title="isAuthItem(item) ? 'Gerenciado pela autenticação' : ''"
            />
          </td>

          <!-- Input da Chave (Readonly para itens de Auth) -->
          <td>
            <input
              type="text"
              v-model="item.key"
              placeholder="Key"
              class="table-input"
              :readonly="isAuthItem(item)"
            />
          </td>

          <!-- Input do Valor -->
          <td class="value-cell">
            <input
              :type="item.show !== false ? 'text' : 'password'"
              v-model="item.value"
              placeholder="Value"
              class="table-input"
              :readonly="isAuthItem(item)"
            />
            <button
              type="button"
              class="icon-btn toggle-btn"
              @click="toggleShow(item)"
              :title="item.show !== false ? 'Hide value' : 'Show value'"
            >
              <svg
                v-if="item.show !== false"
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              <svg
                v-else
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path
                  d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
                ></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
              </svg>
            </button>
          </td>

          <!-- Substitui a célula de ações por esta versão -->
          <td class="col-actions">
            <button
              v-if="!isAuthItem(item)"
              type="button"
              class="icon-btn delete-btn"
              @click="removeRow(index)"
              title="Remove row"
            >
              <!-- Ícone de Lixeira SVG -->
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="3 6 5 6 21 6"></polyline>
                <path
                  d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
                ></path>
                <line x1="10" y1="11" x2="10" y2="17"></line>
                <line x1="14" y1="11" x2="14" y2="17"></line>
              </svg>
            </button>
            <span v-else class="lock-icon" title="Gerenciado pela aba Auth">
              🔒
            </span>
          </td>
        </tr>
      </tbody>
    </table>

    <button type="button" class="add-btn" @click="addRow">+ Add</button>
  </div>
</template>

<style scoped>
.param-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.table th {
  text-align: left;
  padding: 6px 8px;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border-color);
  font-weight: 500;
}

.table td {
  padding: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  vertical-align: middle; /* Mantém o alinhamento vertical uniforme em todas as colunas */
}

.col-check {
  width: 30px;
  text-align: center;
}

.col-actions {
  width: 36px;
  text-align: center;
  vertical-align: middle;
}

.table-input {
  width: 100%;
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-main);
  padding: 4px 8px;
  border-radius: 4px;
  outline: none;
  font-size: 13px;
  box-sizing: border-box;
}

.table-input:focus {
  background: var(--bg-dark);
  border-color: #0e639c;
}

.table-input[readonly] {
  opacity: 0.7;
  cursor: not-allowed;
}

.auth-row {
  background: rgba(14, 99, 156, 0.05);
}

/* Mantém o comportamento de célula de tabela nativo */
.value-cell {
  position: relative;
}

.value-cell .table-input {
  padding-right: 28px;
  display: block;
}

/* Centraliza o botão de visibilidade sem afetar a altura da linha */
.toggle-btn {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
}

.icon-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-btn:hover {
  color: var(--text-main);
  background: rgba(255, 255, 255, 0.08);
}

/* Centraliza o botão dentro da célula */
.delete-btn {
  margin: 0 auto;
}

.delete-btn:hover {
  color: #f44336;
  background: rgba(244, 67, 54, 0.1);
}

.lock-icon {
  font-size: 11px;
  opacity: 0.6;
  cursor: help;
  display: inline-block;
}

.add-btn {
  align-self: flex-start;
  background: transparent;
  border: 1px dashed var(--border-color);
  color: var(--text-muted);
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
}

.add-btn:hover {
  border-color: #0e639c;
  color: var(--text-main);
}
</style>
