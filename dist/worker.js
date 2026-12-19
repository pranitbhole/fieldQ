import init, {
  get_replay_frames_data_json_with_progress as parse,
} from "./rl_replay_subtr_actor.js";
import { compact } from "./parse.mjs";
onmessage = async ({ data }) => {
  try {
    await init();
    postMessage(
      compact(
        JSON.parse(
          new TextDecoder().decode(parse(new Uint8Array(data), () => {})),
        ),
      ),
    );
  } catch {
    postMessage(null);
  }
};
