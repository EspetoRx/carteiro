<script setup lang="ts">
import { toRef } from "vue";
import { PhCaretLeft, PhCaretRight, PhColumns, PhCookie, PhRows } from "@phosphor-icons/vue";

import { useI18n } from "../../../i18n";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
import type { RequestPanelEmit } from "../../../types/requests/request";
const { t } = useI18n();

const props = defineProps<{ panel: RequestPanelState; horizontalLayout: boolean; showLayoutToggle: boolean }>();
const emit = defineEmits<RequestPanelEmit>();
const tabsContainer = toRef(props.panel, "tabsContainer");
const tabsList = toRef(props.panel, "tabsList");
const tabsMeasure = toRef(props.panel, "tabsMeasure");
const tabsActions = toRef(props.panel, "tabsActions");
</script>

<template>
  <div ref="tabsContainer" class="tabs">
    <button
      v-if="panel.hasTabOverflow && panel.overflowSide === 'left'"
      class="tabs-expand-shortcut tabs-expand-shortcut--left"
      type="button"
      :title="t('tabs.expand')"
      :aria-label="t('tabs.expand')"
      :aria-expanded="panel.isTabMenuOpen"
      @click="panel.isTabMenuOpen = !panel.isTabMenuOpen"
    >
      <PhCaretLeft :size="16" aria-hidden="true" />
    </button>

    <div ref="tabsList" class="tabs-list">
      <button
        v-for="tab in panel.availableTabs.filter((item) =>
          panel.visibleTabIds.includes(item.id),
        )"
        :key="tab.id"
        :data-request-tab="tab.id"
        :class="[{ active: panel.activeTab === tab.id }, tab.statusClass]"
        @click="
          panel.activeTab = tab.id;
          panel.isTabMenuOpen = false;
        "
      >
        {{ tab.label }}
        <span
          v-if="tab.badge !== undefined"
          class="badge"
          :class="tab.badgeClass"
        >
          {{ tab.badge }}
        </span>
        <span
          v-if="tab.hasIndicator"
          class="auth-indicator"
          title="Active Authentication"
        ></span>
      </button>
    </div>

    <button
      v-if="panel.hasTabOverflow && panel.overflowSide === 'right'"
      class="tabs-expand-shortcut"
      type="button"
      :title="t('tabs.expand')"
      :aria-label="t('tabs.expand')"
      :aria-expanded="panel.isTabMenuOpen"
      @click="panel.isTabMenuOpen = !panel.isTabMenuOpen"
    >
      <PhCaretRight :size="16" aria-hidden="true" />
    </button>

    <div ref="tabsMeasure" class="tabs-measure-list" aria-hidden="true">
      <button
        v-for="tab in panel.availableTabs"
        :key="tab.id"
        :data-tab-id="tab.id"
        :class="[{ active: panel.activeTab === tab.id }, tab.statusClass]"
        tabindex="-1"
      >
        {{ tab.label }}
        <span
          v-if="tab.badge !== undefined"
          class="badge"
          :class="tab.badgeClass"
        >
          {{ tab.badge }}
        </span>
        <span v-if="tab.hasIndicator" class="auth-indicator"></span>
      </button>
    </div>

    <div ref="tabsActions" class="tabs-actions">
      <button
        class="cookie-manager-shortcut"
        type="button"
        :title="t('cookies.open')"
        :aria-label="t('cookies.open')"
        @click="emit('cookie-manager')"
      >
        <span aria-hidden="true"><PhCookie :size="18"></PhCookie></span>
        <span v-if="panel.cookies.length" class="cookie-manager-shortcut__count">
          {{ panel.cookies.length }}
        </span>
      </button>
      <button
        v-if="showLayoutToggle"
        class="panel-layout-toggle"
        type="button"
        :title="
          t(
            horizontalLayout
              ? 'layout.switchToVertical'
              : 'layout.switchToHorizontal',
          )
        "
        :aria-label="
          t(
            horizontalLayout
              ? 'layout.switchToVertical'
              : 'layout.switchToHorizontal',
          )
        "
        :aria-pressed="horizontalLayout"
        @click="emit('toggle-panel-layout')"
      >
        <PhRows v-if="horizontalLayout" :size="18" aria-hidden="true" />
        <PhColumns v-else :size="18" aria-hidden="true" />
      </button>
    </div>
    <div
      v-if="panel.isTabMenuOpen"
      class="tabs-expand-menu"
      :class="`tabs-expand-menu--${panel.overflowSide}`"
      role="menu"
    >
      <button
        v-for="tab in panel.overflowTabs"
        :key="tab.id"
        :data-request-tab="tab.id"
        type="button"
        role="menuitemradio"
        :aria-checked="panel.activeTab === tab.id"
        :class="{ active: panel.activeTab === tab.id }"
        @click="
          panel.activeTab = tab.id;
          panel.isTabMenuOpen = false;
        "
      >
        {{ tab.label }}
      </button>
    </div>
  </div>
</template>
