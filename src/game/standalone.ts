// Entry point of the single-file HTML build (see scripts/build-html.sh).
import { mountGame } from "./app";

const root = document.getElementById("game");
if (root) mountGame(root);
