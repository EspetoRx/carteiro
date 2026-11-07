import { ref, watch } from "vue";
import { useI18n } from "../../../i18n";
import type { ResponsePanelProps } from "../../../types/requests/response";

export function useResponseAnnouncement(props: ResponsePanelProps) {
  const { t } = useI18n();
  const message = ref("");
  let responseAtStart = props.response;
  watch(
    () => [props.loading, props.response, props.error, props.testResult, props.postRequestResult] as const,
    ([loading, response, error, tests, script], previous) => {
      if (loading) {
        if (!previous?.[0]) {
          responseAtStart = response;
          message.value = t("a11y.requestStarted");
        }
        return;
      }
      if (error && (error !== previous?.[2] || previous?.[0])) {
        message.value = t(
          error === "Request cancelled by user." || error === "Error: Request cancelled by user."
            ? "a11y.requestStopped"
            : "a11y.requestFailed",
        );
      } else if (previous?.[0] && response === responseAtStart) {
        message.value = t("a11y.requestStopped");
      } else if (response && (response !== previous?.[1] || previous?.[0] || tests !== previous?.[3] || script !== previous?.[4])) {
        const summary = t("a11y.requestCompleted", {
          status: response.status,
          duration: Math.round(response.elapsed_ms),
        });
        const parts = [summary];
        if (tests) {
          parts.push(t("a11y.testSummary", {
            passed: tests.assertions.filter(assertion => assertion.passed).length,
            total: tests.assertions.length,
            errors: tests.error ? 1 : 0,
          }));
        }
        if (script) {
          parts.push(t("a11y.postScriptSummary", {
            passed: script.assertions.filter(assertion => assertion.passed).length,
            total: script.assertions.length,
            errors: script.error ? 1 : 0,
          }));
        }
        message.value = parts.join(" ");
      } else if (previous?.[0]) {
        message.value = t("a11y.requestStopped");
      }
    },
    { flush: "post" },
  );
  return message;
}
