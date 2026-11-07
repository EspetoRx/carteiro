/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

declare module "virtual:carteiro-icon-data" {
  import type { IconifyIcon } from "@iconify/vue";
  const data: Record<string, Record<string, IconifyIcon>>;
  export default data;
}
