<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "../../i18n";
import { open, save, readTextFile, writeTextFile } from "../../utils/files/fileSystem";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../utils/security/credentialProtection";

const { t } = useI18n();
const supportedExtensions = [
  "json",
  "yaml",
  "yml",
  "xml",
  "txt",
  "bru",
  "env",
  "cenv",
  "creq",
  "cwsk",
  "cflw",
  "cflow",
];
const sourceFile = ref<{ path: string; name: string; content: string } | null>(
  null,
);
const findings = ref<string[]>([]);
const errorMessage = ref("");
const isScanning = ref(false);
const isSaving = ref(false);
const statusMessage = ref("");

async function reviewExportedFile() {
  isScanning.value = true;
  errorMessage.value = "";
  statusMessage.value = "";
  sourceFile.value = null;
  findings.value = [];
  try {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: t("security.exportFileTypes"),
          extensions: supportedExtensions,
        },
      ],
    });
    if (!selected || Array.isArray(selected)) return;
    const content = await readTextFile(selected);
    sourceFile.value = {
      path: selected,
      name: selected.split(/[/\\]/).pop() || selected,
      content,
    };
    findings.value = [
      ...new Set(
        findCredentialValues(content).map((finding) =>
          finding.path === "$" ? finding.field : finding.path,
        ),
      ),
    ];
    statusMessage.value = findings.value.length
      ? t("security.exportFileFindings", { count: findings.value.length })
      : t("security.exportFileClean");
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  } finally {
    isScanning.value = false;
  }
}

async function saveSanitizedCopy() {
  const source = sourceFile.value;
  if (!source || !findings.value.length || isSaving.value) return;
  isSaving.value = true;
  errorMessage.value = "";
  statusMessage.value = "";
  try {
    const extension = source.name.split(".").pop()?.toLowerCase();
    if (!extension || !supportedExtensions.includes(extension)) {
      throw new Error(t("security.exportFileUnsupported"));
    }
    const baseName = source.name.replace(/\.[^.]+$/, "");
    const outputPath = await save({
      defaultPath: `${baseName}-sanitized.${extension}`,
      filters: [
        {
          name: t("security.exportFileTypes"),
          extensions: [extension],
        },
      ],
    });
    if (!outputPath) return;
    if (outputPath === source.path) {
      throw new Error(t("security.exportFileMustBeCopy"));
    }
    await writeTextFile(
      outputPath,
      redactCredentialValues(source.content),
    );
    statusMessage.value = t("security.exportFileSaved");
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : String(error);
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <section class="settings-section security-settings">
    <header class="settings-section__header">
      <h2>{{ t("settings.security.title") }}</h2>
      <p>{{ t("settings.security.description") }}</p>
    </header>

    <div class="security-settings__actions">
      <button
        type="button"
        class="save-choice-secondary"
        :disabled="isScanning || isSaving"
        @click="reviewExportedFile"
      >
        {{ isScanning ? t("security.exportFileScanning") : t("security.reviewExportedFile") }}
      </button>
      <p v-if="sourceFile" class="security-settings__file">
        {{ sourceFile.name }}
      </p>
      <ul v-if="findings.length" class="security-settings__findings">
        <li v-for="finding in findings" :key="finding">{{ finding }}</li>
      </ul>
      <p v-if="statusMessage" class="security-settings__status" role="status">
        {{ statusMessage }}
      </p>
      <p v-if="errorMessage" class="settings-error" role="alert">
        {{ errorMessage }}
      </p>
      <button
        v-if="findings.length"
        type="button"
        class="save-choice-primary"
        :disabled="isScanning || isSaving"
        @click="saveSanitizedCopy"
      >
        {{ isSaving ? t("security.exportFileSaving") : t("security.saveSanitizedCopy") }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.security-settings__actions {
  display: grid;
  justify-items: start;
  gap: 12px;
}

.security-settings__file {
  margin: 0;
  font-weight: 600;
}

.security-settings__findings {
  width: 100%;
  max-height: 240px;
  margin: 0;
  padding: 10px 10px 10px 30px;
  overflow: auto;
  overflow-wrap: anywhere;
  color: var(--color-warning, #9a6700);
  background: color-mix(in srgb, var(--color-warning, #9a6700) 12%, transparent);
  border-radius: 6px;
  font-family: var(--font-monospace, monospace);
  font-size: 0.85rem;
}

.security-settings__status {
  margin: 0;
}
</style>
