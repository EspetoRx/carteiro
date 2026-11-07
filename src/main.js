import { createApp } from "vue";
import App from "./App.vue";
import { initializeI18n } from "./i18n";
import { ensureEnvironmentSecretsReady } from "./composables/environments/useEnvironments";

initializeI18n().then(async () => {
  await ensureEnvironmentSecretsReady();
  createApp(App).mount("#app");
});
