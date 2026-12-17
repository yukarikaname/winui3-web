import { assetUrl } from "./base.js";
import { flag, frame, isNode, type XbfNode } from "./xaml/node.js";

type Player = HTMLElement & {
  src: string;
  autoPlay: boolean;
  playbackRate: number;
  isPlaying: boolean;
  playAsync: (from: number, to: number, looped: boolean) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
};

type Toggle = HTMLElement & { checked: boolean };

/** The generated LottieLogo1 source is data for its player, not another visual child. */
export function renderAnimatedVisualPlayer(node: XbfNode): HTMLElement {
  const player = document.createElement("winui-animated-visual-player") as Player;
  const source = node.p.Source;
  if (isNode(source) && source.t === "LottieLogo1") {
    player.src = assetUrl("Assets/AnimatedVisuals/LottieLogo1.json");
  }
  player.autoPlay = flag(node, "AutoPlay") ?? true;
  frame(node, player);
  return player;
}

/** AnimatedVisualPlayerPage.xaml.cs: live rate, pause/resume, Stop and EnsurePlaying. */
export function bindAnimatedVisualPlayer(names: Map<string, HTMLElement>) {
  const player = names.get("Player") as Player | undefined;
  const pause = names.get("PauseButton") as Toggle | undefined;
  if (!player || !pause) return;
  const setPaused = (checked: boolean) => {
    pause.checked = checked;
    pause.toggleAttribute("checked", checked);
  };
  const ensurePlaying = () => {
    if (pause.checked) {
      // Setting IsChecked=false raises Unchecked in XAML, which resumes the existing play.
      setPaused(false);
      player.resume();
    } else if (!player.isPlaying) {
      void player.playAsync(0, 1, false);
    }
  };
  names.get("PlayButton")?.addEventListener("click", () => {
    player.playbackRate = 1;
    ensurePlaying();
  });
  pause.addEventListener("toggled", () => {
    if (pause.checked) player.pause();
    else player.resume();
  });
  names.get("StopButton")?.addEventListener("click", () => {
    player.stop();
    setPaused(false);
  });
  names.get("ReverseButton")?.addEventListener("click", () => {
    player.playbackRate = -1;
    ensurePlaying();
  });
}
