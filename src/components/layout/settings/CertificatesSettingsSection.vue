<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "../../../i18n";
import { pickFilePaths } from "../../../utils/filePicker";
import {
  useRequestSettings,
  type CertificateProfile,
} from "../../../utils/requestSettings";

const { t } = useI18n();
const { requestSettings, updateRequestSettings } = useRequestSettings();
const editingId = ref<string | null>(null);
const name = ref("");
const caCertificatePaths = ref<string[]>([]);
const clientCertificatePath = ref("");
const clientPrivateKeyPath = ref("");
const errorMessage = ref("");

function selectActiveCertificate(event: Event) {
  try {
    updateRequestSettings({
      activeCertificateId:
        (event.target as HTMLSelectElement).value || null,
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
  caCertificatePaths.value = [];
  clientCertificatePath.value = "";
  clientPrivateKeyPath.value = "";
  errorMessage.value = "";
}

function editProfile(profile: CertificateProfile) {
  editingId.value = profile.id;
  name.value = profile.name;
  caCertificatePaths.value = [...profile.caCertificatePaths];
  clientCertificatePath.value = profile.clientCertificatePath;
  clientPrivateKeyPath.value = profile.clientPrivateKeyPath;
  errorMessage.value = "";
}

async function addCaCertificates() {
  try {
    const selected = await pickFilePaths(["pem", "crt", "cer", "der"], true);
    caCertificatePaths.value = [
      ...new Set([...caCertificatePaths.value, ...selected]),
    ];
    errorMessage.value = "";
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}

async function chooseClientCertificate() {
  try {
    const [path] = await pickFilePaths(["pem", "crt", "cer"]);
    if (path) clientCertificatePath.value = path;
    errorMessage.value = "";
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}

async function choosePrivateKey() {
  try {
    const [path] = await pickFilePaths(["pem", "key"]);
    if (path) clientPrivateKeyPath.value = path;
    errorMessage.value = "";
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}

function saveProfile() {
  errorMessage.value = "";
  if (!name.value.trim()) {
    errorMessage.value = t("settings.certificates.nameRequired");
    return;
  }
  if (Boolean(clientCertificatePath.value) !== Boolean(clientPrivateKeyPath.value)) {
    errorMessage.value = t("settings.certificates.clientPairRequired");
    return;
  }
  const id = editingId.value ?? crypto.randomUUID();
  const profile: CertificateProfile = {
    id,
    name: name.value.trim(),
    caCertificatePaths: [...caCertificatePaths.value],
    clientCertificatePath: clientCertificatePath.value,
    clientPrivateKeyPath: clientPrivateKeyPath.value,
  };
  try {
    updateRequestSettings({
      certificateProfiles: [
        ...requestSettings.value.certificateProfiles.filter(
          (item) => item.id !== id,
        ),
        profile,
      ],
      activeCertificateId: requestSettings.value.activeCertificateId ?? id,
    });
    resetForm();
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}

function deleteProfile(profile: CertificateProfile) {
  try {
    updateRequestSettings({
      certificateProfiles: requestSettings.value.certificateProfiles.filter(
        (item) => item.id !== profile.id,
      ),
      activeCertificateId:
        requestSettings.value.activeCertificateId === profile.id
          ? null
          : requestSettings.value.activeCertificateId,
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
      <h2>{{ t("settings.certificates.title") }}</h2>
      <p>{{ t("settings.certificates.description") }}</p>
    </header>

    <section class="profile-panel">
      <header class="profile-panel__header">
        <h3>{{ t("settings.certificates.active") }}</h3>
        <select
          class="settings-control"
          :value="requestSettings.activeCertificateId ?? ''"
          @change="selectActiveCertificate"
        >
          <option value="">{{ t("settings.certificates.disabled") }}</option>
          <option
            v-for="profile in requestSettings.certificateProfiles"
            :key="profile.id"
            :value="profile.id"
          >
            {{ profile.name }}
          </option>
        </select>
      </header>

      <div class="profile-list">
        <div
          v-for="profile in requestSettings.certificateProfiles"
          :key="profile.id"
          class="profile-list__item"
        >
          <span>
            <strong>{{ profile.name }}</strong>
            <small>
              {{
                t("settings.certificates.caCount", {
                  count: profile.caCertificatePaths.length,
                })
              }}
            </small>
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
            ? t("settings.certificates.editProfile")
            : t("settings.certificates.newProfile")
        }}
      </h3>
      <label class="form-field">
        <span>{{ t("settings.common.name") }}</span>
        <input v-model="name" class="settings-control" autocomplete="off" />
      </label>

      <div class="form-field">
        <span>{{ t("settings.certificates.caCertificates") }}</span>
        <small>{{ t("settings.certificates.caHelp") }}</small>
        <ul v-if="caCertificatePaths.length" class="path-list">
          <li v-for="path in caCertificatePaths" :key="path">
            <span>{{ path }}</span>
            <button
              type="button"
              class="text-button text-button--danger"
              :aria-label="t('settings.certificates.removeFile', { path })"
              @click="caCertificatePaths = caCertificatePaths.filter((item) => item !== path)"
            >
              ×
            </button>
          </li>
        </ul>
        <button type="button" class="secondary-button" @click="addCaCertificates">
          {{ t("settings.certificates.addCa") }}
        </button>
      </div>

      <div class="form-field">
        <span>{{ t("settings.certificates.clientCertificate") }}</span>
        <small>{{ t("settings.certificates.clientHelp") }}</small>
        <div class="file-picker-row">
          <span>{{ clientCertificatePath || t("settings.certificates.noFile") }}</span>
          <button
            type="button"
            class="secondary-button"
            @click="chooseClientCertificate"
          >
            {{ t("settings.certificates.chooseFile") }}
          </button>
        </div>
      </div>

      <div class="form-field">
        <span>{{ t("settings.certificates.privateKey") }}</span>
        <div class="file-picker-row">
          <span>{{ clientPrivateKeyPath || t("settings.certificates.noFile") }}</span>
          <button
            type="button"
            class="secondary-button"
            @click="choosePrivateKey"
          >
            {{ t("settings.certificates.chooseFile") }}
          </button>
        </div>
        <button
          v-if="clientCertificatePath || clientPrivateKeyPath"
          type="button"
          class="text-button text-button--danger clear-pair-button"
          @click="
            clientCertificatePath = '';
            clientPrivateKeyPath = '';
          "
        >
          {{ t("settings.certificates.clearClientPair") }}
        </button>
      </div>

      <p v-if="errorMessage" class="settings-error" role="alert">
        {{ errorMessage }}
      </p>
      <div class="form-actions">
        <button type="submit" class="primary-button">
          {{ t("settings.common.save") }}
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

<style scoped src="../../../styles/layout/settings/certificates-settings-section.css"></style>
