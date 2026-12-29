import { terrainFields } from "./terrain-fields.js?rev=20261229-r2";

const fields = terrainFields();
self.postMessage(fields, [fields.biome.buffer, fields.rain.buffer]);
