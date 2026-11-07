import { shallowRef } from "vue";

export interface AppConfirmationOptions {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface AppConfirmation extends AppConfirmationOptions {
  id: number;
  message: string;
  resolve: (confirmed: boolean) => void;
}

export const appConfirmations = shallowRef<AppConfirmation[]>([]);

let nextConfirmationId = 0;

export function confirmAppAction(
  message: string,
  options: AppConfirmationOptions = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    appConfirmations.value = [
      ...appConfirmations.value,
      { id: ++nextConfirmationId, message, resolve, ...options },
    ];
  });
}

export function dismissAppConfirmation(id: number, confirmed: boolean) {
  const confirmation = appConfirmations.value.find((item) => item.id === id);
  if (!confirmation) return;
  appConfirmations.value = appConfirmations.value.filter(
    (item) => item.id !== id,
  );
  confirmation.resolve(confirmed);
}
