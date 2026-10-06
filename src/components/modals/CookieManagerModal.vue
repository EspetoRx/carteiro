<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import {
  useCookieJar,
  type ManagedCookie,
} from "../../composables/useCookieJar";
import {
  PhCookie,
  PhMagnifyingGlass,
  PhPencilSimple,
  PhPlus,
  PhX,
} from "@phosphor-icons/vue";

const props = defineProps<{
  isOpen: boolean;
  currentUrl?: string;
}>();

const emit = defineEmits<{
  (event: "close"): void;
}>();

const { t } = useI18n();
const { cookies, domains, addOrUpdateCookie, removeCookie, removeDomain } =
  useCookieJar();

const selectedDomain = ref("*");
const search = ref("");
const draft = ref<Partial<ManagedCookie> | null>(null);
const expiresInput = ref("");
const editingId = ref<string | null>(null);

const visibleCookies = computed(() => {
  const query = search.value.trim().toLowerCase();
  return cookies.value
    .filter(
      (cookie) =>
        selectedDomain.value === "*" || cookie.domain === selectedDomain.value,
    )
    .filter(
      (cookie) =>
        !query ||
        cookie.name.toLowerCase().includes(query) ||
        cookie.value.toLowerCase().includes(query) ||
        cookie.domain.toLowerCase().includes(query),
    )
    .sort((left, right) => left.name.localeCompare(right.name));
});

const currentHost = computed(() => {
  try {
    return props.currentUrl ? new URL(props.currentUrl).hostname : "localhost";
  } catch {
    return "localhost";
  }
});

watch(
  () => props.isOpen,
  (isOpen) => {
    if (
      isOpen &&
      selectedDomain.value !== "*" &&
      !domains.value.includes(selectedDomain.value)
    ) {
      selectedDomain.value = "*";
    }
  },
);

function beginAdd() {
  editingId.value = null;
  expiresInput.value = "";
  draft.value = {
    name: "",
    value: "",
    domain:
      selectedDomain.value === "*" ? currentHost.value : selectedDomain.value,
    path: "/",
    hostOnly: true,
    secure: false,
    httpOnly: false,
    sameSite: "",
    enabled: true,
  };
}

function beginEdit(cookie: ManagedCookie) {
  editingId.value = cookie.id;
  draft.value = { ...cookie };
  expiresInput.value = cookie.expiresAt
    ? new Date(
        cookie.expiresAt -
          new Date(cookie.expiresAt).getTimezoneOffset() * 60_000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
}

function saveDraft() {
  if (!draft.value?.name?.trim() || !draft.value.domain?.trim()) return;
  if (editingId.value) removeCookie(editingId.value);
  addOrUpdateCookie({
    ...draft.value,
    name: draft.value.name.trim(),
    domain: draft.value.domain.trim(),
    path: draft.value.path?.startsWith("/") ? draft.value.path : "/",
    expiresAt: expiresInput.value
      ? new Date(expiresInput.value).getTime()
      : null,
  });
  draft.value = null;
  editingId.value = null;
}

function deleteSelectedDomain() {
  if (selectedDomain.value === "*") return;
  if (
    window.confirm(
      t("cookies.clearDomainPrompt", { domain: selectedDomain.value }),
    )
  ) {
    removeDomain(selectedDomain.value);
    selectedDomain.value = "*";
  }
}

function close() {
  draft.value = null;
  emit("close");
}
</script>

<template>
  <div
    v-if="isOpen"
    class="cookie-manager-overlay"
    @click.self="close"
    @keydown.esc="close"
  >
    <section
      class="cookie-manager"
      role="dialog"
      aria-modal="true"
      :aria-label="t('cookies.title')"
    >
      <header class="cookie-manager__header">
        <div>
          <h2>{{ t("cookies.title") }}</h2>
          <p>{{ t("cookies.subtitle") }}</p>
        </div>
        <button
          class="cookie-manager__icon-button"
          type="button"
          :title="t('cookies.close')"
          @click="close"
        >
          <PhX :size="16" weight="bold" aria-hidden="true" />
        </button>
      </header>

      <div class="cookie-manager__toolbar">
        <label class="cookie-manager__search">
          <PhMagnifyingGlass :size="16" aria-hidden="true" />
          <input
            v-model="search"
            type="search"
            :placeholder="t('cookies.search')"
          />
        </label>
        <button class="cookie-manager__primary" type="button" @click="beginAdd">
          <PhPlus :size="16" aria-hidden="true" /> {{ t("cookies.add") }}
        </button>
      </div>

      <div class="cookie-manager__body">
        <nav class="cookie-manager__domains" :aria-label="t('cookies.domains')">
          <button
            type="button"
            :class="{ selected: selectedDomain === '*' }"
            @click="selectedDomain = '*'"
          >
            {{ t("cookies.allDomains") }}
            <span>{{ cookies.length }}</span>
          </button>
          <button
            v-for="domain in domains"
            :key="domain"
            type="button"
            :class="{ selected: selectedDomain === domain }"
            @click="selectedDomain = domain"
          >
            <span class="cookie-manager__domain-name">{{ domain }}</span>
            <span>{{
              cookies.filter((cookie) => cookie.domain === domain).length
            }}</span>
          </button>
        </nav>

        <div class="cookie-manager__content">
          <div v-if="draft" class="cookie-manager__editor">
            <div class="cookie-manager__editor-heading">
              <h3>{{ editingId ? t("cookies.edit") : t("cookies.add") }}</h3>
              <button
                class="cookie-manager__icon-button"
                type="button"
                :title="t('cookies.close')"
                @click="draft = null"
              >
                <PhX :size="16" weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form class="cookie-manager__form" @submit.prevent="saveDraft">
              <label>
                {{ t("cookies.name") }}
                <input v-model="draft.name" required autocomplete="off" />
              </label>
              <label>
                {{ t("cookies.value") }}
                <input v-model="draft.value" autocomplete="off" />
              </label>
              <label>
                {{ t("cookies.domain") }}
                <input v-model="draft.domain" required autocomplete="off" />
              </label>
              <label>
                {{ t("cookies.path") }}
                <input v-model="draft.path" autocomplete="off" />
              </label>
              <label>
                {{ t("cookies.expires") }}
                <input v-model="expiresInput" type="datetime-local" />
              </label>
              <label>
                {{ t("cookies.sameSite") }}
                <select v-model="draft.sameSite" class="augmented-select">
                  <option value="">{{ t("cookies.unspecified") }}</option>
                  <option value="Strict">Strict</option>
                  <option value="Lax">Lax</option>
                  <option value="None">None</option>
                </select>
              </label>
              <label class="cookie-manager__check"
                ><input v-model="draft.hostOnly" type="checkbox" />
                {{ t("cookies.hostOnly") }}</label
              >
              <label class="cookie-manager__check"
                ><input v-model="draft.secure" type="checkbox" /> Secure</label
              >
              <label class="cookie-manager__check"
                ><input v-model="draft.httpOnly" type="checkbox" />
                HttpOnly</label
              >
              <label class="cookie-manager__check"
                ><input v-model="draft.enabled" type="checkbox" />
                {{ t("cookies.enabled") }}</label
              >
              <div class="cookie-manager__editor-actions">
                <button
                  class="cookie-manager__secondary"
                  type="button"
                  @click="draft = null"
                >
                  {{ t("common.cancel") }}
                </button>
                <button class="cookie-manager__primary" type="submit">
                  {{ t("common.save") }}
                </button>
              </div>
            </form>
          </div>

          <div class="cookie-manager__table-header">
            <span>{{
              selectedDomain === "*" ? t("cookies.allDomains") : selectedDomain
            }}</span>
            <button
              v-if="selectedDomain !== '*'"
              class="cookie-manager__text-button"
              type="button"
              @click="deleteSelectedDomain"
            >
              {{ t("cookies.clearDomain") }}
            </button>
          </div>
          <div v-if="visibleCookies.length" class="cookie-manager__table-wrap">
            <table class="cookie-manager__table">
              <thead>
                <tr>
                  <th>{{ t("cookies.enabled") }}</th>
                  <th>{{ t("cookies.name") }}</th>
                  <th>{{ t("cookies.value") }}</th>
                  <th>{{ t("cookies.domain") }} / {{ t("cookies.path") }}</th>
                  <th>{{ t("cookies.expires") }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="cookie in visibleCookies" :key="cookie.id">
                  <td>
                    <input
                      :checked="cookie.enabled"
                      type="checkbox"
                      :aria-label="t('cookies.enabled')"
                      @change="
                        addOrUpdateCookie({
                          ...cookie,
                          enabled: ($event.target as HTMLInputElement).checked,
                        })
                      "
                    />
                  </td>
                  <td class="cookie-manager__cell-name">
                    {{ cookie.name }}
                    <small v-if="cookie.secure || cookie.httpOnly">{{
                      [
                        cookie.secure ? "Secure" : "",
                        cookie.httpOnly ? "HttpOnly" : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    }}</small>
                  </td>
                  <td class="cookie-manager__cell-value" :title="cookie.value">
                    {{ cookie.value }}
                  </td>
                  <td>
                    {{ cookie.domain }}<small>{{ cookie.path }}</small>
                  </td>
                  <td>
                    {{
                      cookie.expiresAt
                        ? new Date(cookie.expiresAt).toLocaleString()
                        : t("cookies.session")
                    }}
                  </td>
                  <td class="cookie-manager__row-actions">
                    <button
                      type="button"
                      :title="t('cookies.edit')"
                      @click="beginEdit(cookie)"
                    >
                      <PhPencilSimple :size="16" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      :title="t('cookies.delete')"
                      @click="removeCookie(cookie.id)"
                    >
                      <PhX :size="14" weight="bold" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="cookie-manager__empty">
            <PhCookie :size="28" aria-hidden="true" />
            <strong>{{ t("cookies.emptyTitle") }}</strong>
            <span>{{ t("cookies.emptyDescription") }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cookie-manager-overlay {
  position: fixed;
  inset: 0;
  z-index: 2100;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.68);
}

.cookie-manager {
  display: flex;
  flex-direction: column;
  width: min(1080px, calc(100vw - 40px));
  height: min(720px, calc(100vh - 48px));
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text-main);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.45);
}

.cookie-manager__header,
.cookie-manager__toolbar,
.cookie-manager__table-header,
.cookie-manager__editor-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.cookie-manager__header {
  padding: 18px 22px;
  border-bottom: 1px solid var(--border-color);
}

.cookie-manager__header h2,
.cookie-manager__editor-heading h3 {
  margin: 0;
  color: var(--text-main);
  font-size: 17px;
  font-weight: 600;
}

.cookie-manager__header p {
  margin: 4px 0 0;
  color: var(--text-muted);
  font-size: 12px;
}

.cookie-manager__toolbar {
  justify-content: flex-end;
  padding: 12px 18px;
  border-bottom: 1px solid var(--border-color);
}

.cookie-manager__search {
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(320px, 48%);
  padding: 7px 10px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  color: var(--text-muted);
}

.cookie-manager__search input,
.cookie-manager__form input:not([type="checkbox"]),
.cookie-manager__form select {
  width: 100%;
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--bg-input);
  color: var(--text-main);
  font: inherit;
  box-sizing: border-box;
}

.cookie-manager__search input {
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
}

.cookie-manager__body {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}

.cookie-manager__domains {
  overflow-y: auto;
  padding: 8px;
  border-right: 1px solid var(--border-color);
}

.cookie-manager__domains button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 34px;
  padding: 7px 9px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  text-align: left;
  cursor: pointer;
}

.cookie-manager__domains button.selected,
.cookie-manager__domains button:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.cookie-manager__domains button > span:last-child {
  color: var(--text-muted);
  font-size: 11px;
}

.cookie-manager__domain-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cookie-manager__content {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.cookie-manager__table-header {
  min-height: 42px;
  padding: 0 14px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 12px;
  font-weight: 600;
}

.cookie-manager__text-button {
  border: 0;
  background: transparent;
  color: #e06c75;
  font: inherit;
  cursor: pointer;
}

.cookie-manager__table-wrap {
  min-height: 0;
  overflow: auto;
}

.cookie-manager__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 12px;
}

.cookie-manager__table th,
.cookie-manager__table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--border-color);
  text-align: left;
  vertical-align: middle;
}

.cookie-manager__table th {
  position: sticky;
  top: 0;
  background: var(--bg-card);
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 600;
  z-index: 1;
}

.cookie-manager__table th:first-child,
.cookie-manager__table td:first-child {
  width: 58px;
  text-align: center;
}

.cookie-manager__table th:nth-child(2) {
  width: 17%;
}
.cookie-manager__table th:nth-child(3) {
  width: 22%;
}
.cookie-manager__table th:nth-child(4) {
  width: 20%;
}
.cookie-manager__table th:nth-child(5) {
  width: 19%;
}
.cookie-manager__table th:last-child {
  width: 72px;
}

.cookie-manager__table td {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cookie-manager__table td small {
  display: block;
  margin-top: 3px;
  color: var(--text-muted);
  font-size: 10px;
}

.cookie-manager__cell-name {
  font-weight: 600;
}

.cookie-manager__cell-value {
  color: var(--text-muted);
}

.cookie-manager__row-actions {
  white-space: nowrap;
}

.cookie-manager__row-actions button,
.cookie-manager__icon-button {
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.cookie-manager__row-actions button:hover,
.cookie-manager__icon-button:hover {
  border-color: var(--border-color);
  color: var(--text-main);
}

.cookie-manager__empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px;
  color: var(--text-muted);
  text-align: center;
  font-size: 12px;
}

.cookie-manager__empty > span:first-child {
  color: #61afef;
  font-size: 24px;
}

.cookie-manager__empty strong {
  color: var(--text-main);
  font-size: 14px;
}

.cookie-manager__editor {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow-y: auto;
  padding: 16px;
  background: var(--bg-card);
}

.cookie-manager__editor-heading {
  margin-bottom: 14px;
}

.cookie-manager__form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.cookie-manager__form > label:not(.cookie-manager__check) {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--text-muted);
  font-size: 11px;
}

.cookie-manager__check {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--text-main);
  font-size: 12px;
}

.cookie-manager__editor-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}

.cookie-manager__primary,
.cookie-manager__secondary {
  min-height: 32px;
  padding: 6px 12px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: transparent;
  color: var(--text-main);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.cookie-manager__primary {
  border-color: #1677b8;
  background: #0e639c;
  color: #fff;
}

.cookie-manager__primary:hover {
  background: #1177bb;
}
.cookie-manager__secondary:hover {
  background: var(--bg-hover);
}

@media (max-width: 700px) {
  .cookie-manager-overlay {
    padding: 10px;
  }
  .cookie-manager {
    width: calc(100vw - 20px);
    height: calc(100vh - 20px);
  }
  .cookie-manager__body {
    grid-template-columns: 132px minmax(0, 1fr);
  }
  .cookie-manager__table th:nth-child(4),
  .cookie-manager__table td:nth-child(4),
  .cookie-manager__table th:nth-child(5),
  .cookie-manager__table td:nth-child(5) {
    display: none;
  }
  .cookie-manager__form {
    grid-template-columns: 1fr;
  }
}

.augmented-select {
  height: 32px;
}
</style>
