<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import {
  useCookieJar,
  type ManagedCookie,
} from "../../composables/requests/useCookieJar";
import {
  PhCookie,
  PhGlobe,
  PhMagnifyingGlass,
  PhPencilSimple,
  PhPlus,
  PhFloppyDisk,
  PhTrash,
  PhX,
} from "@phosphor-icons/vue";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";
import { confirmAppAction } from "../../composables/app/useAppConfirmations";
import BaseModal from "../common/BaseModal.vue";

const props = defineProps<{
  isOpen: boolean;
  currentUrl?: string;
}>();

const emit = defineEmits<{
  (event: "close"): void;
}>();

const { t } = useI18n();
const desktopRuntime = isDesktopRuntime();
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

async function deleteSelectedDomain() {
  if (selectedDomain.value === "*") return;
  if (await confirmAppAction(
    t("cookies.clearDomainPrompt", { domain: selectedDomain.value }),
    { danger: true },
  )) {
    removeDomain(selectedDomain.value);
    selectedDomain.value = "*";
  }
}

function close() {
  draft.value = null;
  emit("close");
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") close();
}
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="t('cookies.title')"
    :description="desktopRuntime ? t('cookies.subtitle') : undefined"
    overlay-class="cookie-manager-overlay"
    dialog-class="cookie-manager"
    :show-close-button="false"
    @keydown="handleKeydown"
    @close="close"
  >
    <template #header="{ titleId }">
      <header class="cookie-manager__header">
        <div>
          <h2 :id="titleId">{{ t("cookies.title") }}</h2>
          <p v-if="desktopRuntime">{{ t("cookies.subtitle") }}</p>
        </div>
        <button
          id="cookie-manager-close"
          class="cookie-manager__icon-button"
          type="button"
          :title="t('cookies.close')"
          @click="close"
        >
          <PhX :size="16" weight="bold" aria-hidden="true" />
        </button>
      </header>
    </template>

    <p v-if="!desktopRuntime" class="cookie-manager__browser-notice">
        {{ t("cookies.browserNotice") }}
    </p>

      <div v-if="desktopRuntime" class="cookie-manager__toolbar">
        <label class="cookie-manager__search">
          <span>{{ t("cookies.search") }}</span>
          <span class="cookie-manager__search-control">
            <PhMagnifyingGlass :size="16" aria-hidden="true" />
            <input
              v-model="search"
              type="search"
              :placeholder="t('cookies.search')"
            />
          </span>
        </label>
        <button class="cookie-manager__primary" type="button" @click="beginAdd">
          <PhPlus :size="16" aria-hidden="true" /> {{ t("cookies.add") }}
        </button>
      </div>

      <div v-if="desktopRuntime" class="cookie-manager__body">
        <nav class="cookie-manager__domains" :aria-label="t('cookies.domains')">
          <button
            type="button"
            :class="{ selected: selectedDomain === '*' }"
            @click="selectedDomain = '*'"
          >
            <PhGlobe :size="16" aria-hidden="true" />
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
            <PhGlobe :size="16" aria-hidden="true" />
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
                  <PhX :size="16" aria-hidden="true" />
                  {{ t("common.cancel") }}
                </button>
                <button class="cookie-manager__primary" type="submit">
                  <PhFloppyDisk :size="16" aria-hidden="true" />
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
              class="cookie-manager__text-button danger"
              type="button"
              @click="deleteSelectedDomain"
            >
              <PhTrash :size="16" aria-hidden="true" />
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
                      class="danger"
                      @click="removeCookie(cookie.id)"
                    >
                      <PhTrash :size="16" aria-hidden="true" />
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
  </BaseModal>
</template>

<style scoped src="../../styles/requests/cookie-manager-modal.css"></style>
