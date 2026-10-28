import { ref } from "vue";

export interface AppAlert {
  id: number;
  message: string;
}

export const appAlerts = ref<AppAlert[]>([]);

let nextAlertId = 0;

export function showAppAlert(message: string) {
  appAlerts.value.push({ id: ++nextAlertId, message });
}

export function dismissAppAlert(id: number) {
  appAlerts.value = appAlerts.value.filter((alert) => alert.id !== id);
}
