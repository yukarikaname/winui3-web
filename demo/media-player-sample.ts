import type { WinUIMediaPlayerElement } from "../src/media-player-element/media-player-element.js";

/** MediaPlayerElementPage.xaml.cs: replace Player1.Source with the picked storage file. */
export function bindMediaPlayerSample(names: Map<string, HTMLElement>) {
  const player = names.get("Player1") as WinUIMediaPlayerElement | undefined;
  const button = names.get("OpenFileButton");
  if (!player || !button) return;
  let objectUrl: string | undefined;
  button.addEventListener("click", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.hidden = true;
    document.body.append(input);
    input.addEventListener("cancel", () => input.remove());
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(file);
      player.src = objectUrl;
      player.autoPlay = false;
    });
    input.click();
  });
}
