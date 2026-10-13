<script setup lang="ts">
import { ref } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import {
  useRequestSettings,
  type ProxyProfile,
} from "../../../utils/requestSettings";

const { t } = useI18n();
const { requestSettings, updateRequestSettings } = useRequestSettings();
const editingId = ref<string | null>(null);
const name = ref("");
const url = ref("");
const username = ref("");
const password = ref("");
const useAuthentication = ref(false);
const errorMessage = ref("");
const saving = ref(false);

function selectActiveProxy(event: Event) {
  try {
    updateRequestSettings({
      activeProxyId: (event.target as HTMLSelectElement).value || null,
    });
    errorMessage.value = "";
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}

function resetForm() {
  editingId.value = null;
  name.value = "";
  url.value = "";
  username.value = "";
  password.value = "";
  useAuthentication.value = false;
  errorMessage.value = "";
}

function editProfile(profile: ProxyProfile) {
  editingId.value = profile.id;
  name.value = profile.name;
  url.value = profile.url;
  username.value = profile.username;
  password.value = "";
  useAuthentication.value = profile.useAuthentication;
  errorMessage.value = "";
}

async function saveProfile() {
  errorMessage.value = "";
  const trimmedName = name.value.trim();
  const trimmedUrl = url.value.trim();
  if (!trimmedName || !trimmedUrl) {
    errorMessage.value = t("settings.proxy.required");
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    errorMessage.value = t("settings.proxy.invalidUrl");
    return;
  }
  if (!["http:", "https:", "socks5:", "socks5h:"].includes(parsedUrl.protocol)) {
    errorMessage.value = t("settings.proxy.invalidProtocol");
    return;
  }
  if (parsedUrl.username || parsedUrl.password) {
    errorMessage.value = t("settings.proxy.urlCredentials");
    return;
  }
  if (useAuthentication.value && !username.value.trim()) {
    errorMessage.value = t("settings.proxy.usernameRequired");
    return;
  }

  const previous = requestSettings.value.proxyProfiles.find(
    (profile) => profile.id === editingId.value,
  );
  const profileId = editingId.value ?? crypto.randomUUID();
  const hasSavedPassword =
    useAuthentication.value &&
    (password.value.length > 0 || Boolean(previous?.hasSavedPassword));
  if (useAuthentication.value && !hasSavedPassword) {
    errorMessage.value = t("settings.proxy.passwordRequired");
    return;
  }

  const profile: ProxyProfile = {
    id: profileId,
    name: trimmedName,
    url: parsedUrl.toString(),
    username: username.value.trim(),
    useAuthentication: useAuthentication.value,
    hasSavedPassword,
  };

  saving.value = true;
  try {
    if (useAuthentication.value && password.value) {
      if (!isTauri()) throw new Error(t("settings.proxy.keyringUnavailable"));
      await invoke("set_proxy_secret", {
        profileId,
        password: password.value,
      });
    } else if (!useAuthentication.value && previous?.hasSavedPassword) {
      await invoke("delete_proxy_secret", { profileId });
    }
    updateRequestSettings({
      proxyProfiles: [
        ...requestSettings.value.proxyProfiles.filter(
          (item) => item.id !== profileId,
        ),
        profile,
      ],
      activeProxyId: requestSettings.value.activeProxyId ?? profileId,
    });
    resetForm();
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  } finally {
    saving.value = false;
  }
}

async function deleteProfile(profile: ProxyProfile) {
  errorMessage.value = "";
  try {
    if (profile.hasSavedPassword) {
      if (!isTauri()) throw new Error(t("settings.proxy.keyringUnavailable"));
      await invoke("delete_proxy_secret", { profileId: profile.id });
    }
    const profiles = requestSettings.value.proxyProfiles.filter(
      (item) => item.id !== profile.id,
    );
    updateRequestSettings({
      proxyProfiles: profiles,
      activeProxyId:
        requestSettings.value.activeProxyId === profile.id
          ? null
          : requestSettings.value.activeProxyId,
    });
    if (editingId.value === profile.id) resetForm();
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}
</script>

<template>
  <section class="settings-section">
    <header class="settings-section__header">
      <h2>{{ t("settings.proxy.title") }}</h2>
      <p>{{ t("settings.proxy.description") }}</p>
    </header>

    <section class="profile-panel">
      <header class="profile-panel__header">
        <h3>{{ t("settings.proxy.active") }}</h3>
        <select
          class="settings-control"
          :value="requestSettings.activeProxyId ?? ''"
          @change="selectActiveProxy"
        >
          <option value="">{{ t("settings.proxy.disabled") }}</option>
          <option
            v-for="profile in requestSettings.proxyProfiles"
            :key="profile.id"
            :value="profile.id"
          >
            {{ profile.name }}
          </option>
        </select>
      </header>

      <div class="profile-list">
        <div
          v-for="profile in requestSettings.proxyProfiles"
          :key="profile.id"
          class="profile-list__item"
        >
          <span>
            <strong>{{ profile.name }}</strong>
            <small>{{ profile.url }}</small>
          </span>
          <span class="profile-actions">
            <button type="button" class="text-button" @click="editProfile(profile)">
              {{ t("settings.common.edit") }}
            </button>
            <button
              type="button"
              class="text-button text-button--danger"
              @click="deleteProfile(profile)"
            >
              {{ t("settings.common.delete") }}
            </button>
          </span>
        </div>
      </div>
    </section>

    <form class="profile-panel profile-form" @submit.prevent="saveProfile">
      <h3>
        {{
          editingId
            ? t("settings.proxy.editProfile")
            : t("settings.proxy.newProfile")
        }}
      </h3>
      <label class="form-field">
        <span>{{ t("settings.common.name") }}</span>
        <input v-model="name" class="settings-control" autocomplete="off" />
      </label>
      <label class="form-field">
        <span>{{ t("settings.proxy.url") }}</span>
        <input
          v-model="url"
          class="settings-control"
          type="url"
          placeholder="http://proxy.example.com:8080"
          autocomplete="off"
        />
        <small>{{ t("settings.proxy.urlHelp") }}</small>
      </label>
      <label class="form-toggle">
        <input v-model="useAuthentication" type="checkbox" />
        <span>{{ t("settings.proxy.authentication") }}</span>
      </label>
      <template v-if="useAuthentication">
        <label class="form-field">
          <span>{{ t("settings.proxy.username") }}</span>
          <input
            v-model="username"
            class="settings-control"
            autocomplete="username"
          />
        </label>
        <label class="form-field">
          <span>{{ t("settings.proxy.password") }}</span>
          <input
            v-model="password"
            class="settings-control"
            type="password"
            autocomplete="new-password"
            :placeholder="
              editingId && requestSettings.proxyProfiles.find((item) => item.id === editingId)?.hasSavedPassword
                ? t('settings.proxy.passwordSaved')
                : ''
            "
          />
          <small>{{ t("settings.proxy.passwordHelp") }}</small>
        </label>
      </template>
      <p v-if="errorMessage" class="settings-error" role="alert">
        {{ errorMessage }}
      </p>
      <div class="form-actions">
        <button
          type="submit"
          class="primary-button"
          :disabled="saving"
        >
          {{ saving ? t("settings.common.saving") : t("settings.common.save") }}
        </button>
        <button
          v-if="editingId"
          type="button"
          class="text-button"
          @click="resetForm"
        >
          {{ t("settings.common.cancel") }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.settings-section {
  max-width: 1040px;
  min-height: 100%;
  padding: 24px;
  box-sizing: border-box;
}

.settings-section__header h2 {
  margin: 0 0 5px;
  color: var(--text-main);
  font-size: 18px;
  font-weight: 600;
}

.settings-section__header p {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.5;
}

.profile-panel {
  max-width: 760px;
  margin-top: 18px;
  padding: 16px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: var(--bg-card);
}

.profile-panel h3,
.profile-panel__header h3 {
  margin: 0;
  color: var(--text-main);
  font-size: 13px;
  font-weight: 600;
}

.profile-panel__header,
.profile-list__item,
.form-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.profile-list {
  display: grid;
  margin-top: 10px;
}

.profile-list__item {
  padding: 10px 0;
  border-top: 1px solid var(--border-color);
}

.profile-list__item > span:first-child {
  display: grid;
  min-width: 0;
  gap: 4px;
  color: var(--text-main);
}

.profile-list__item small,
.form-field small {
  overflow-wrap: anywhere;
  color: var(--text-muted);
  font-size: 11px;
}

.profile-form {
  display: grid;
  gap: 14px;
}

.form-field {
  display: grid;
  gap: 6px;
  color: var(--text-main);
  font-size: 12px;
}

.settings-control {
  min-width: 0;
  min-height: 34px;
  padding: 7px 9px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  color: var(--text-main);
  background: var(--bg-input, var(--bg-main));
}

select.settings-control {
  box-sizing: border-box;
  height: 42px;
  min-height: 42px;
}

.form-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-main);
  font-size: 12px;
}

.profile-actions,
.form-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.text-button,
.primary-button {
  border: 0;
  color: var(--text-main);
  background: transparent;
  cursor: pointer;
  font-size: 12px;
}

.text-button--danger {
  color: var(--danger, #e14b4b);
}

.primary-button {
  padding: 8px 12px;
  border-radius: 5px;
  color: var(--accent-contrast, white);
  background: var(--accent-color);
}

.primary-button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.settings-error {
  margin: 0;
  color: var(--danger, #e14b4b);
  font-size: 12px;
}

@media (max-width: 560px) {
  .settings-section {
    padding: 16px;
  }

  .profile-panel__header,
  .profile-list__item {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
