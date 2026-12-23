import type { AppId } from "./usePlaygroundStore";

/** Points the viewfinder at the device's own camera. */
export const QR_CAMERA = "camera";

/**
 * A scanner's viewfinder, for the calling component: which code on this
 * page it is aimed at, or the device's camera, and what it read.
 */
export function useQrViewfinder(app: AppId, onRead: (parts: string[]) => void) {
  const { t } = useI18n();
  const aim = useQrAim(app);

  /**
   * The code aimed at, by id, or the camera. Follows the newest code; with
   * none on the page it waits ("") rather than ask for the real camera,
   * which is there to choose.
   */
  const chosen = ref<string | null>(null);
  const source = computed({
    get: () => chosen.value ?? aim.visible.value[0]?.id ?? "",
    set: (value: string) => {
      chosen.value = value;
    },
  });
  /** What the camera reports while the parts of an animated code come in. */
  const cameraProgress = ref(0);

  const target = computed(() =>
    aim.visible.value.find((qr) => qr.id === source.value)
  );
  const frames = useQrFrames(() => target.value?.parts ?? [], {
    interval: 200,
  });
  const progress = computed(() =>
    source.value === QR_CAMERA ? cameraProgress.value : aim.progress.value
  );

  function appName(name: AppId): string {
    return t(`apps.${name}.name`);
  }

  /** The codes in view, then the camera, which each app names itself. */
  const options = computed(() => [
    ...aim.visible.value.map((qr) => ({
      id: qr.id,
      label: `${appName(qr.app)} · ${qr.label}`,
    })),
    { id: QR_CAMERA, label: "" },
  ]);

  // A code that goes away lets the scanner follow the newest again.
  watch(
    () => aim.visible.value.map((qr) => qr.id).join(","),
    () => {
      if (
        chosen.value &&
        chosen.value !== QR_CAMERA &&
        !aim.visible.value.some((qr) => qr.id === chosen.value)
      ) {
        chosen.value = null;
      }
    }
  );

  async function read() {
    const id = target.value?.id;
    if (!id) {
      return;
    }
    aim.aimAt(id);
    const parts = await aim.read();
    if (parts && target.value?.id === id) {
      onRead(parts);
    }
  }

  // Aimed at a code, the camera reads it frame by frame; a code that
  // changes (Jade's next screen) is read again.
  watch(
    () => (target.value ? `${target.value.id}:${target.value.parts[0]}` : ""),
    (key) => {
      aim.stop();
      if (key) {
        void read();
      }
    },
    { immediate: true }
  );

  return {
    appName,
    cameraProgress,
    frameSvg: frames.svg,
    options,
    progress,
    read,
    reading: aim.reading,
    source,
    target,
  };
}
