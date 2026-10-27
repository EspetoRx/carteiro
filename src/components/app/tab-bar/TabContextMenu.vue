<script setup lang="ts">
import { toRefs } from "vue";
import {
  PhPencilSimple,
  PhFloppyDisk,
  PhBookmarkSimple,
  PhCopy,
  PhSquare,
  PhCaretDoubleLeft,
  PhCaretDoubleRight,
  PhListBullets,
  PhArrowBendUpLeft,
  PhArrowBendDownRight,
  PhX,
  PhTrashSimple,
} from "@phosphor-icons/vue";
import type { Tab } from "../../../types/app/tab";
import { useI18n } from "../../../i18n";
import { isRenameProtected } from "../../../utils/app/tab-bar/tabPresentation";
import {
  formatShortcut,
  getShortcutBinding,
} from "../../../utils/settings/shortcuts";
import type { TabContextMenuController } from "../../../composables/app/tab-bar/useTabContextMenu";
import TabMoveTargets from "./TabMoveTargets.vue";

const props = defineProps<{
  controller: TabContextMenuController;
  tabCount: number;
  getTabLabel: (tab: Tab) => string;
}>();
const { t } = useI18n();
function shortcut(id: string) {
  return formatShortcut(getShortcutBinding(id));
}
const {
  contextMenu,
  currentContextTab,
  otherTabs,
  hasTabsToLeft,
  hasTabsToRight,
  hasCloseableTabs,
  showMoveTabMenu,
  showBeforeMenu,
  showAfterMenu,
  closeContextMenu,
  toggleMoveTabMenu,
  toggleBeforeMenu,
  toggleAfterMenu,
  handleSaveTab,
  handleSaveToCollection,
  handleDuplicateTab,
  handleRenameTab,
  handleCloseOtherTabs,
  handleCloseTabsLeft,
  handleCloseTabsRight,
  handleCloseTab,
  handleCloseAllTabs,
  handleMoveTab,
} = toRefs(props.controller);
</script>

<template>
  <div
    v-if="contextMenu.tabId"
    class="tab-context-menu"
    :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
    @click.stop
    @contextmenu.prevent="closeContextMenu"
  >
    <button
      id="tab-context-rename"
      v-if="
        currentContextTab &&
        !currentContextTab.isSettings &&
        !isRenameProtected(currentContextTab)
      "
      class="context-menu-item"
      @click="handleRenameTab"
    >
      <PhPencilSimple
        class="context-menu-icon"
        :size="16"
        aria-hidden="true"
      />
      <span>{{ t("tabs.rename") }}</span>
      <span class="context-menu-shortcut">{{ shortcut("rename-tab") }}</span>
    </button>

    <button
      v-if="
        !currentContextTab?.environmentId &&
        !currentContextTab?.isSettings &&
        !currentContextTab?.documentation
      "
      class="context-menu-item"
      @click="handleSaveTab"
    >
      <PhFloppyDisk
        class="context-menu-icon"
        :size="16"
        aria-hidden="true"
      />
      <span>{{ t("tabs.saveCreQ") }}</span>
    </button>

    <button
      v-if="
        currentContextTab &&
        !currentContextTab.environmentId &&
        !currentContextTab.isSettings &&
        !currentContextTab.documentation &&
        !currentContextTab.savedRequestId
      "
      class="context-menu-item"
      @click="handleSaveToCollection"
    >
      <PhBookmarkSimple
        class="context-menu-icon"
        :size="16"
        aria-hidden="true"
      />
      <span>Save to Collection</span>
    </button>

    <button
      v-if="
        !currentContextTab?.environmentId &&
        !currentContextTab?.isSettings &&
        !currentContextTab?.documentation
      "
      class="context-menu-item"
      @click="handleDuplicateTab"
    >
      <PhCopy class="context-menu-icon" :size="16" aria-hidden="true" />
      <span>{{ t("tabs.duplicate") }}</span>
      <span class="context-menu-shortcut">{{ shortcut("duplicate-tab") }}</span>
    </button>

    <button
      v-if="hasCloseableTabs && tabCount > 1"
      class="context-menu-item"
      @click="handleCloseOtherTabs"
    >
      <PhSquare class="context-menu-icon" :size="16" aria-hidden="true" />
      <span>Close other tabs</span>
    </button>

    <button
      v-if="hasCloseableTabs && hasTabsToLeft"
      class="context-menu-item"
      @click="handleCloseTabsLeft"
    >
      <PhCaretDoubleLeft
        class="context-menu-icon"
        :size="16"
        aria-hidden="true"
      />
      <span>Close tabs to left</span>
    </button>

    <button
      v-if="hasCloseableTabs && hasTabsToRight"
      class="context-menu-item"
      @click="handleCloseTabsRight"
    >
      <PhCaretDoubleRight
        class="context-menu-icon"
        :size="16"
        aria-hidden="true"
      />
      <span>Close tabs to right</span>
    </button>

    <div v-if="otherTabs.length > 0" class="context-menu-subsection">
      <button class="context-menu-item" @click="toggleMoveTabMenu">
        <PhListBullets
          class="context-menu-icon"
          :size="16"
          aria-hidden="true"
        />
        <span>Move tab</span>
      </button>

      <div v-if="showMoveTabMenu" class="context-menu-submenu">
        <div class="context-menu-subsection">
          <button
            class="context-menu-item submenu-item"
            @click.stop="toggleBeforeMenu"
          >
            <span class="context-menu-label">
              <PhArrowBendUpLeft
                class="context-menu-icon"
                :size="16"
                aria-hidden="true"
              />
              <span>Before</span>
            </span>
          </button>

          <div
            v-if="showBeforeMenu"
            class="context-menu-submenu context-menu-submenu--nested"
          >
            <TabMoveTargets
              :tabs="otherTabs"
              :get-tab-label="getTabLabel"
              @select="handleMoveTab($event, 'before')"
            />
          </div>
        </div>

        <div class="context-menu-subsection">
          <button
            class="context-menu-item submenu-item"
            @click.stop="toggleAfterMenu"
          >
            <span class="context-menu-label">
              <PhArrowBendDownRight
                class="context-menu-icon"
                :size="16"
                aria-hidden="true"
              />
              <span>After</span>
            </span>
          </button>

          <div
            v-if="showAfterMenu"
            class="context-menu-submenu context-menu-submenu--nested"
          >
            <TabMoveTargets
              :tabs="otherTabs"
              :get-tab-label="getTabLabel"
              @select="handleMoveTab($event, 'after')"
            />
          </div>
        </div>
      </div>
    </div>

    <button
      v-if="hasCloseableTabs"
      id="tab-context-close"
      class="context-menu-item"
      @click="handleCloseTab"
    >
      <PhX class="context-menu-icon" :size="16" aria-hidden="true" />
      <span>Close tab</span>
      <span class="context-menu-shortcut">{{ shortcut("close-request") }}</span>
    </button>

    <button
      v-if="tabCount"
      id="tab-context-close-all"
      class="context-menu-item"
      @click="handleCloseAllTabs"
    >
      <PhTrashSimple
        class="context-menu-icon"
        :size="16"
        aria-hidden="true"
      />
      <span>{{ t("tabs.closeAll") }}</span>
      <span class="context-menu-shortcut">{{ shortcut("close-all-requests") }}</span>
    </button>
  </div>
</template>
