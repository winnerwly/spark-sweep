import { createApp } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import App from "./App.vue";
import "./styles/index.css";

createApp(App).mount("#app");

async function firstPaint() {
  await Promise.allSettled(
    Array.from(document.images, (image) => image.decode()),
  );
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

if (isTauri()) {
  // WebKit can finish navigation before it paints. Some hidden webviews
  // suspend animation frames, so bound the wait for the first paint.
  const root = document.documentElement;
  root.dataset.preparing = "";
  Promise.race([
    firstPaint(),
    new Promise((resolve) => setTimeout(resolve, 600)),
  ])
    .then(() => invoke("reveal_main"))
    .catch(console.error)
    .finally(() => delete root.dataset.preparing);
}
