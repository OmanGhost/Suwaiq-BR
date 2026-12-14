import { writeFileSync } from "node:fs";
import { layout, waves } from "./erangle-layout.js";
const { boxes, items, spawns, homes } = layout();
const buildings = homes
  .filter((h) => h.floors > 1)
  .map((h) => [h.x, h.z, h.floors]);
writeFileSync(
  new URL("./erangle.json", import.meta.url),
  JSON.stringify({ boxes, items, spawns, buildings, waves }),
);
console.log(boxes.length, items.length);
