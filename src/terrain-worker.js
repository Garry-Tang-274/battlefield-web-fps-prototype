import { terrainFields } from "./terrain-fields.js?rev=20261226-r3";

const fields = terrainFields();
self.postMessage(fields, [fields.biome.buffer, fields.rain.buffer]);
