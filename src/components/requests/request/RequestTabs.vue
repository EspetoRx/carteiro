<script setup lang="ts">
import { nextTick, ref, toRef, watch } from "vue";
import { keyboardListIndex } from "../../../utils/app/keyboardNavigation";
import { PhCaretLeft, PhCaretRight, PhColumns, PhCookie, PhRows } from "@phosphor-icons/vue";

import { useI18n } from "../../../i18n";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
import type { RequestPanelEmit } from "../../../types/requests/request";
const { t } = useI18n();

const props = defineProps<{ panel: RequestPanelState; horizontalLayout: boolean; showLayoutToggle: boolean; idPrefix: string }>();
const panel = props.panel;
const emit = defineEmits<RequestPanelEmit>();
const tabsContainer = toRef(props.panel, "tabsContainer");
const tabsList = toRef(props.panel, "tabsList");
const tabsMeasure = toRef(props.panel, "tabsMeasure");
const tabsActions = toRef(props.panel, "tabsActions");
const pendingFocus = ref<string | null>(null);
watch([pendingFocus, () => props.panel.visibleTabIds], () => {
  if (!pendingFocus.value) return;
  const target = document.getElementById(`${props.idPrefix}-tab-${pendingFocus.value}`);
  if (target) {
    target.focus();
    pendingFocus.value = null;
  }
}, { flush: "post" });

function selectTab(id: RequestPanelState["activeTab"], focus = false) {
  if (focus) pendingFocus.value = id;
  panel.activeTab = id;
  panel.isTabMenuOpen = false;
}

function navigate(event: KeyboardEvent, id: string) {
  const tabs = props.panel.availableTabs;
  const index = keyboardListIndex(event, tabs.findIndex(tab => tab.id === id), tabs.length);
  if (index === undefined) return;
  event.preventDefault();
  void selectTab(tabs[index].id, true);
}

async function toggleMenu() {
  panel.isTabMenuOpen = !panel.isTabMenuOpen;
  await nextTick();
  if (props.panel.isTabMenuOpen) {
    document.getElementById(`${props.idPrefix}-menu`)?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus();
  }
}

function menuKey(event: KeyboardEvent) {
  const menu = event.currentTarget as HTMLElement;
  if (event.key === "Escape" || event.key === "Tab") {
    panel.isTabMenuOpen = false;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      document.getElementById(`${props.idPrefix}-overflow`)?.focus();
    }
    return;
  }
  const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
  const index = keyboardListIndex(event, items.indexOf(document.activeElement as HTMLElement), items.length);
  if (index !== undefined) { event.preventDefault(); items[index]?.focus(); }
}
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
      :id="`${idPrefix}-overflow`"
      aria-haspopup="menu"
      :aria-controls="`${idPrefix}-menu`"
      @click="toggleMenu"
    >
      <PhCaretLeft :size="16" aria-hidden="true" />
    </button>

    <div ref="tabsList" class="tabs-list" role="tablist" :aria-label="t('request.navigation')">
      <button
        v-for="tab in panel.availableTabs.filter((item) =>
          panel.visibleTabIds.includes(item.id),
        )"
        :key="tab.id"
        :data-request-tab="tab.id"
        :id="`${idPrefix}-tab-${tab.id}`"
        type="button"
        role="tab"
        :aria-selected="panel.activeTab === tab.id"
        :aria-controls="`${idPrefix}-panel`"
        :tabindex="panel.activeTab === tab.id ? 0 : -1"
        :class="[{ active: panel.activeTab === tab.id }, tab.statusClass]"
        @click="selectTab(tab.id)"
        @keydown="navigate($event, tab.id)"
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
          :title="t('request.sectionAuth')"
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
      :id="`${idPrefix}-overflow`"
      aria-haspopup="menu"
      :aria-controls="`${idPrefix}-menu`"
      @click="toggleMenu"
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
      :id="`${idPrefix}-menu`"
      :aria-label="t('request.navigation')"
      @keydown="menuKey"
    >
      <button
        v-for="tab in panel.overflowTabs"
        :key="tab.id"
        :data-request-tab="tab.id"
        type="button"
        role="menuitemradio"
        :aria-checked="panel.activeTab === tab.id"
        :class="{ active: panel.activeTab === tab.id }"
        @click="selectTab(tab.id, true)"
      >
        {{ tab.label }}
      </button>
    </div>
  </div>
</template>
