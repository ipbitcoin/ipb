/**
 * Reads QR codes from the camera into `video` until one decodes, then
 * stops the camera and hands over the text. `onResult` returns false to
 * keep reading, as for the frames of an animated QR. `problem` says why
 * it can't start: no camera API, or permission denied.
 */
export function useQrScanner(
  video: Readonly<Ref<HTMLVideoElement | null>>,
  onResult: (text: string) => boolean
) {
  const problem = ref<"" | "unsupported" | "denied">("");
  let stream: MediaStream | undefined;
  let frame = 0;
  let stopped = false;
  /** The last text read, so a frame held in view counts once. */
  let last = "";

  function stop() {
    stopped = true;
    cancelAnimationFrame(frame);
    for (const track of stream?.getTracks() ?? []) {
      track.stop();
    }
  }

  onMounted(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      problem.value = "unsupported";
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "environment" },
      });
    } catch {
      problem.value = "denied";
      return;
    }
    if (stopped || !video.value) {
      stop();
      return;
    }
    video.value.srcObject = stream;
    try {
      await video.value.play();
    } catch {
      stop();
      problem.value = "unsupported";
      return;
    }
    const { default: jsQR } = await import("jsqr");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    const scan = () => {
      const element = video.value;
      if (stopped || !element || !context) {
        return;
      }
      if (element.videoWidth > 0) {
        const scale = Math.min(1, 480 / element.videoWidth);
        canvas.width = Math.round(element.videoWidth * scale);
        canvas.height = Math.round(element.videoHeight * scale);
        context.drawImage(element, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height);
        if (code?.data && code.data !== last) {
          last = code.data;
          if (onResult(code.data)) {
            stop();
            return;
          }
        }
      }
      frame = requestAnimationFrame(scan);
    };
    frame = requestAnimationFrame(scan);
  });

  onBeforeUnmount(stop);
  return { problem };
}
