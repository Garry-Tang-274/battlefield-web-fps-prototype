import { generate } from "./loadout.mjs";
import { hands } from "./gloves.mjs";
import { operators } from "./operator.mjs";
import { vehicle } from "./scout.mjs";
import { coaster } from "./coaster.mjs";
import { skylark } from "./skylark.mjs";

await generate();
await hands();
await operators();
await vehicle();
await skylark();
await coaster();
await import("./silhouettes.mjs");
