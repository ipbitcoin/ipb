/** One request to the bank: whether it is under way, and what refused it. */
export function useBevolutAction() {
  const { t } = useI18n();
  const { clock } = useBevolutFormat();
  const busy = ref(false);
  const failure = ref("");

  async function run(action: () => Promise<void>) {
    if (busy.value) {
      return;
    }
    busy.value = true;
    failure.value = "";
    try {
      await action();
    } catch (error) {
      const code = errorCode(error);
      const retryAt = errorRetryAt(error);
      failure.value =
        code === "bank-top-up-limit" && retryAt
          ? t("bevolut.topUp.limit", { time: clock(retryAt) })
          : t(`errors.${code}`);
    } finally {
      busy.value = false;
    }
  }

  return { busy, failure, run };
}
