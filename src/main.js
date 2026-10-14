import { createApp } from "vue";
import App from "./App.vue";
import { initializeI18n } from "./i18n";

initializeI18n().then(() => {
  createApp(App).mount("#app");
});
