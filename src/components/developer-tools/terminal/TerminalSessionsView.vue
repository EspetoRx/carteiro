<script setup lang="ts">
import { PhCaretLeft, PhCaretRight, PhTerminal, PhPlus, PhX } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import { useTerminalSessions } from "../../../composables/developer-tools/terminal/useTerminalSessions";

const props = defineProps<{ isOpen: boolean; isDesktop: boolean; active: boolean }>();
const { t } = useI18n();
const {
  sessions,
  activeSessionId,
  errorMessage,
  viewport,
  sessionsList,
  hasSessionOverflow,
  canScrollSessionsLeft,
  canScrollSessionsRight,
  scrollSessions,
  updateSessionNavigation,
  registerTerminalHost,
  startSession,
  selectSession,
  closeSession,
} = useTerminalSessions(props);
</script>

<template>
  <div
    class="terminal-panel__terminal-view"
    v-show="active"
  >
    <div class="terminal-panel__sessions-toolbar">
      <div v-if="sessions.length" class="terminal-panel__sessions-nav">
        <button
          v-if="hasSessionOverflow"
          type="button"
          class="terminal-panel__session-nav-button"
          :aria-label="t('terminal.previousSession')"
          :title="t('terminal.previousSession')"
          :disabled="!canScrollSessionsLeft"
          @click="scrollSessions(-1)"
        >
          <PhCaretLeft :size="15" aria-hidden="true" />
        </button>
        <div
          ref="sessionsList"
          class="terminal-panel__sessions"
          role="tablist"
          @scroll="updateSessionNavigation"
        >
          <div
            v-for="session in sessions"
            :key="session.id"
            :data-session-id="session.id"
            class="terminal-panel__session"
            :class="{ 'is-active': activeSessionId === session.id }"
          >
            <button
              type="button"
              role="tab"
              class="terminal-panel__session-tab"
              :aria-selected="activeSessionId === session.id"
              @click="selectSession(session.id)"
            >
              <PhTerminal :size="14" aria-hidden="true" />
              {{ t("terminal.session", { number: session.number }) }}
              <span
                v-if="session.starting"
                class="terminal-panel__session-state"
                >…</span
              >
              <span
                v-else-if="session.exited"
                class="terminal-panel__session-state"
                >●</span
              >
            </button>
            <button
              type="button"
              class="terminal-panel__session-close"
              :aria-label="t('terminal.closeSession')"
              :title="t('terminal.closeSession')"
              :disabled="session.starting"
              @click="closeSession(session.id)"
            >
              <PhX :size="13" aria-hidden="true" />
            </button>
          </div>
        </div>
        <button
          v-if="hasSessionOverflow"
          type="button"
          class="terminal-panel__session-nav-button"
          :aria-label="t('terminal.nextSession')"
          :title="t('terminal.nextSession')"
          :disabled="!canScrollSessionsRight"
          @click="scrollSessions(1)"
        >
          <PhCaretRight :size="15" aria-hidden="true" />
        </button>
      </div>

      <div class="terminal-panel__actions">
        <button
          type="button"
          class="terminal-panel__action"
          :aria-label="t('terminal.newSession')"
          :title="t('terminal.newSession')"
          :disabled="!isDesktop"
          @click="startSession"
        >
          <PhPlus :size="16" aria-hidden="true" />
        </button>
      </div>
    </div>

    <p v-if="errorMessage" class="terminal-panel__error" role="alert">
      {{ errorMessage }}
    </p>
    <div
      ref="viewport"
      class="terminal-panel__viewport"
      :class="{ 'is-empty': sessions.length === 0 }"
    >
      <p v-if="!isDesktop" class="terminal-panel__unavailable">
        {{ t("terminal.unavailable") }}
      </p>
      <template v-else-if="sessions.length">
        <div
          v-for="session in sessions"
          :key="session.id"
          :ref="(element) => registerTerminalHost(session.id, element)"
          class="terminal-panel__screen"
          v-show="activeSessionId === session.id"
        ></div>
      </template>
      <div v-else-if="isDesktop" class="terminal-panel__empty">
        <PhTerminal :size="20" aria-hidden="true" />
        <span>{{ t("terminal.newSession") }}</span>
      </div>
    </div>
  </div>
</template>
