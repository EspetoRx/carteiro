<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "../../../i18n";
import { useRequestSettings } from "../../../utils/requestSettings";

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

<style scoped>
.settings-section {
  max-width: 1040px;
  min-height: 100%;
  padding: 24px;
  box-sizing: border-box;
}

.settings-section__header h2,
.request-settings__header h3 {
  margin: 0;
  color: var(--text-main);
  font-size: 1.1rem;
  font-weight: 650;
}

.settings-section__header p,
.request-settings__header p {
  margin: 0.35rem 0 0;
  color: var(--text-muted);
  line-height: 1.5;
}

.request-settings {
  max-width: 760px;
  margin-top: 1.5rem;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: var(--bg-card);
}

.request-settings__header {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-color);
}

.request-settings__header h3 {
  margin: 0 0 4px;
  font-size: 13px;
}

.request-settings__header p {
  margin: 0;
  font-size: 11px;
}

.request-settings__list {
  display: flex;
  flex-direction: column;
}

.request-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 64px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border-color);
}

.request-setting:last-child {
  border-bottom: 0;
}

.request-setting__copy {
  display: grid;
  gap: 4px;
  color: var(--text-main);
}

.request-setting__copy small {
  max-width: 38rem;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.4;
}

.request-setting__control {
  box-sizing: border-box;
  flex: 0 0 9rem;
  width: 9rem;
  min-width: 0;
  min-height: 34px;
  padding: 7px 9px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  color: var(--text-main);
  background: var(--bg-input, var(--bg-main));
}

.request-setting select.request-setting__control {
  flex: 0 0 12rem;
  width: 12rem;
  min-width: 12rem;
  height: 42px;
  min-height: 42px;
}

.request-setting__input-wrap {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--text-muted);
}

.request-setting__number {
  flex: 0 0 9rem;
  width: 9rem;
}

.request-setting__switch {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0;
  border: 0;
  color: var(--text-main);
  background: transparent;
  cursor: pointer;
}

.request-setting__switch-track {
  display: flex;
  align-items: center;
  width: 2.3rem;
  height: 1.3rem;
  padding: 0.15rem;
  border-radius: 1rem;
  background: var(--border-color);
}

.request-setting__switch[aria-checked="true"] .request-setting__switch-track {
  background: var(--accent-color);
}

.request-setting__switch-thumb {
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  background: white;
  transition: transform 120ms ease;
}

.request-setting__switch[aria-checked="true"] .request-setting__switch-thumb {
  transform: translateX(1rem);
}

.settings-error {
  margin: 0.75rem 0 0;
  color: var(--danger, #e14b4b);
}

@media (max-width: 560px) {
  .settings-section {
    padding: 16px;
  }

  .request-setting {
    align-items: stretch;
    flex-direction: column;
    padding: 0.9rem 0;
  }

  .request-setting__input-wrap {
    align-self: flex-start;
  }

  .request-setting__control {
    max-width: 100%;
  }

  .request-setting select.request-setting__control {
    flex-basis: auto;
    width: 100%;
    min-width: 0;
  }
}
</style>
