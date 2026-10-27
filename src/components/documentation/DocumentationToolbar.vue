<script setup lang="ts">
import { PhMagnifyingGlass } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import carteiroLogo from "../../assets/carteiro.png";

defineProps<{ visibleCount: number; totalCount: number }>();
const searchQuery = defineModel<string>({ required: true });
const { t } = useI18n();
</script>

<template>
  <header class="docs-toolbar">
    <div class="docs-brand">
      <img class="docs-brand-mark" :src="carteiroLogo" alt="Carteiro" />
      <div>
        <span class="docs-eyebrow">{{ t("docs.eyebrow") }}</span>
        <strong>{{ t("docs.title") }}</strong>
      </div>
    </div>

    <label class="docs-search">
      <PhMagnifyingGlass :size="16" aria-hidden="true" />
      <input
        v-model="searchQuery"
        type="search"
        :placeholder="t('docs.searchPlaceholder')"
        :aria-label="t('docs.searchAria')"
      />
      <span class="docs-search-count">
        {{ visibleCount }} / {{ totalCount }}
      </span>
    </label>
  </header>
</template>
