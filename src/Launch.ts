import {
  fetchDecodeAndAttachBuffer,
  type BufferPlaybackHandle,
} from "./lib/audioBufferLoader";
import { Spectrogram } from "./lib/Spectogram";
import { addAudioWorkletModule } from "./lib/utils/addAudioWorkletModule";
import { createAudioContext } from "./lib/utils/createAudioContext";
import { getAudioWorklet } from "./lib/utils/getAudioWorklet";
export { addAudioWorkletModule } from "./lib/utils/addAudioWorkletModule";
export { connectAudioWorkletNode } from "./lib/utils/connectAudioWorkletNode";
export { createAudioContext } from "./lib/utils/createAudioContext";
export { createAudioWorkletNode } from "./lib/utils/createAudioWorkletNode";
export { getAudioWorklet } from "./lib/utils/getAudioWorklet";

export function Launch(
  moduleURL: string | URL,
  _name: string,
  options: {
    audioContextOptions?: AudioContextOptions | undefined;
    workletOptions?: WorkletOptions | undefined;
    audioWorkletNodeOptions?: AudioWorkletNodeOptions | undefined;
  }
): () => void {
  const { audioContextOptions, workletOptions } = options;

  const audioContext: AudioContext = createAudioContext(audioContextOptions);
  const audioWorklet: AudioWorklet = getAudioWorklet(audioContext);

  let cv: HTMLCanvasElement | null = null;
  let spectogram: Spectrogram | null = null;
  let master: GainNode | null = null;
  // const workletNode: AudioWorkletNode | null = null;
  let started: boolean = false;

  const handles: {
    drums: BufferPlaybackHandle | null;
    guitar: BufferPlaybackHandle | null;
    horns: BufferPlaybackHandle | null;
    keys: BufferPlaybackHandle | null;
    bass: BufferPlaybackHandle | null;
    start(): void;
    stop(): void;
    destroy(): void;
  } = {
    drums: null,
    guitar: null,
    horns: null,
    keys: null,
    bass: null,
    start() {
      this.drums?.start(); // plays into master (so your scope/spectrum can tap it)
      // this.guitar?.start();
      // this.bass?.start();
      // this.keys?.start();
      // this.horns?.start();
    },
    stop() {
      this.drums?.stop();
      // this.guitar?.stop();
      // this.bass?.stop();
      // this.keys?.stop();
      // this.horns?.stop();
    },
    destroy() {
      this.drums?.destroy();
      // this.guitar?.destroy();
      // this.bass?.destroy();
      // this.keys?.destroy();
      // this.horns?.destroy();
    },
  };

  // ---- App
  const app = document.getElementById("app") as HTMLDivElement;
  app.style.width = "100vw";
  app.style.height = "100vh";
  app.style.background = "black";
  app.style.textAlign = "center";
  app.style.lineHeight = "100vh";
  app.style.color = "white";
  app.style.fontSize = "xx-large";
  app.innerHTML = "Click me!";

  // ---- Canvas
  cv = document.createElement("canvas");
  cv.id = "spectrum";
  cv.style.position = "fixed";
  cv.style.left = "0";
  cv.style.top = "0";
  cv.style.width = "100vw";
  cv.style.height = "100vh";
  cv.style.display = "block";
  cv.style.background = "black";

  const onClick: () => Promise<void> = async () => {
    // First click: build graph + resume audio, once
    if (!started) {
      started = true;

      // ---- App
      app.style.display = "none";
      app.style = "";
      app.innerHTML = "";

      // ---- Canvas
      document.body.appendChild(cv);

      await addAudioWorkletModule(audioWorklet, moduleURL, workletOptions);

      master = audioContext.createGain();

      handles.drums = await fetchDecodeAndAttachBuffer(audioContext, master, {
        input: "/static/audio/mp3/drums.mp3",
        loop: true,
      });
      handles.guitar = await fetchDecodeAndAttachBuffer(audioContext, master, {
        input: "/static/audio/mp3/leadguitar.mp3",
        loop: true,
      });
      handles.bass = await fetchDecodeAndAttachBuffer(audioContext, master, {
        input: "/static/audio/mp3/bassguitar.mp3",
        loop: true,
      });
      handles.keys = await fetchDecodeAndAttachBuffer(audioContext, master, {
        input: "/static/audio/mp3/clav.mp3",
        loop: true,
      });
      handles.horns = await fetchDecodeAndAttachBuffer(audioContext, master, {
        input: "/static/audio/mp3/horns.mp3",
        loop: true,
      });

      // workletNode = createAudioWorkletNode(
      //   audioContext,
      //   name,
      //   audioWorkletNodeOptions
      // );

      // workletNode.connect(master);

      /// Build spectrum analyzer
      spectogram = Spectrogram.createSpectrogram(audioContext, master, cv);
      // spectogram.setFFTSize(32768);
      // spectogram.setFloor(-120.0);
      // spectogram.setCeiling(12.0);
      spectogram.setSmoothingTimeConstant(0.5); // “integration time 0ms”
      // spectogram.setFade(1.0);
      // // spectogram.setScrollPx();
      // spectogram.setLowAtBottom(false);

      master.connect(audioContext.destination);

      // Resume
      if (audioContext.state !== "running") {
        await audioContext.resume();
        handles.start();
      }

      handles.start();

      return;
    }

    // Later clicks: keep your toggle if you want it
    if (audioContext.state === "running") {
      await audioContext.suspend();
      // handles.stop();
    } else if (audioContext.state === "suspended") {
      await audioContext.resume();
      // handles.start();
    }
  };

  document.addEventListener("click", onClick);

  // Cleanup for HMR / navigation
  const destroy: () => void = () => {
    document.removeEventListener("click", onClick);

    try {
      handles.destroy();
      spectogram?.destroy();
    } catch (e) {
      console.error(e);
    }
    // try {
    //   workletNode?.disconnect();
    // } catch (e) {
    //   console.error(e);
    // }
    try {
      master?.disconnect();
    } catch (e) {
      console.error(e);
    }
    try {
      cv?.remove();
    } catch (e) {
      console.error(e);
    }

    // Optional: fully close the context
    try {
      void audioContext.close();
    } catch (e) {
      console.error(e);
    }
  };

  return destroy;
}
