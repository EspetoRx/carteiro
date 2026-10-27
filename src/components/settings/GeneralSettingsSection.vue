<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "../../i18n";
import { useRequestSettings } from "../../utils/requests/requestSettings";

const { t } = useI18n();
const { requestSettings, updateRequestSettings } = useRequestSettings();
const errorMessage = ref("");

function update(changes: Parameters<typeof updateRequestSettings>[0]) {
  errorMessage.value = "";
  try {
    updateRequestSettings(changes);
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  }
}

function setHttpVersion(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (value === "1.1" || value === "2") update({ httpVersion: value });
}

function setRequestNumber(
  key: "requestTimeoutMs" | "maxResponseSizeMb",
  event: Event,
) {
  const input = event.target as HTMLInputElement;
  const value = input.valueAsNumber;
  if (Number.isSafeInteger(value) && value >= 0) {
    update({ [key]: value });
  } else {
    input.value = String(requestSettings.value[key]);
  }
}

function toggleSslVerification() {
  update({
    verifySslCertificate: !requestSettings.value.verifySslCertificate,
  });
}
</script>

<template>
  <section class="settings-section">
    <header class="settings-section__header">
      <h2>{{ t("settings.general.title") }}</h2>
      <p>{{ t("settings.general.description") }}</p>
    </header>

    <section class="request-settings" :aria-label="t('settings.request.title')">
      <header class="request-settings__header">
        <h3>{{ t("settings.request.title") }}</h3>
        <p>{{ t("settings.request.description") }}</p>
      </header>

      <div class="request-settings__list">
        <label class="request-setting">
          <span class="request-setting__copy">
            <span>{{ t("settings.request.httpVersion") }}</span>
            <small>{{ t("settings.request.httpVersionHelp") }}</small>
          </span>
          <select
            id="settings-http-version"
            class="request-setting__control"
            :value="requestSettings.httpVersion"
            @change="setHttpVersion"
          >
            <option value="1.1">HTTP/1.1</option>
            <option value="2">HTTP/2</option>
          </select>
        </label>

        <label class="request-setting">
          <span class="request-setting__copy">
            <span>{{ t("settings.request.timeout") }}</span>
            <small>{{ t("settings.request.timeoutHelp") }}</small>
          </span>
          <span class="request-setting__input-wrap">
            <input
              id="settings-timeout"
              class="request-setting__control request-setting__number"
              type="number"
              min="0"
              step="1"
              :value="requestSettings.requestTimeoutMs"
              :aria-label="t('settings.request.timeout')"
              @change="setRequestNumber('requestTimeoutMs', $event)"
            />
            <span>ms</span>
          </span>
        </label>

        <label class="request-setting">
          <span class="request-setting__copy">
            <span>{{ t("settings.request.maxResponseSize") }}</span>
            <small>{{ t("settings.request.maxResponseSizeHelp") }}</small>
          </span>
          <span class="request-setting__input-wrap">
            <input
              id="settings-response-size"
              class="request-setting__control request-setting__number"
              type="number"
              min="0"
              step="1"
              :value="requestSettings.maxResponseSizeMb"
              :aria-label="t('settings.request.maxResponseSize')"
              @change="setRequestNumber('maxResponseSizeMb', $event)"
            />
            <span>MB</span>
          </span>
        </label>

        <div class="request-setting">
          <span class="request-setting__copy">
            <span>{{ t("settings.request.sslVerification") }}</span>
            <small>{{ t("settings.request.sslVerificationHelp") }}</small>
          </span>
          <button
            id="settings-ssl"
            type="button"
            class="request-setting__switch"
            role="switch"
            :aria-checked="requestSettings.verifySslCertificate"
            :aria-label="t('settings.request.sslVerification')"
            @click="toggleSslVerification"
          >
            <span class="request-setting__switch-track">
              <span class="request-setting__switch-thumb"></span>
            </span>
            <span>
              {{
                requestSettings.verifySslCertificate
                  ? t("settings.request.on")
                  : t("settings.request.off")
              }}
            </span>
          </button>
        </div>
      </div>
    </section>
    <p v-if="errorMessage" class="settings-error" role="alert">
      {{ errorMessage }}
    </p>
  </section>
</template>

<style scoped src="../../styles/settings/general-settings-section.css"></style>
