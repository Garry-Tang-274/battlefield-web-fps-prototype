import path from "node:path";
import fs from "node:fs";

export const destination = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(import.meta.dirname, "../../assets");
const folder = path.join(destination, "models");
fs.mkdirSync(folder, { recursive: true });
export const modelPath = (name) => path.join(folder, name + ".glb");
