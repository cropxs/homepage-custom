import { createHash } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";

import checkAndCopyConfig, { CONF_DIR } from "utils/config/config";

const CONFIG_FILES = [
  "docker.yaml",
  "settings.yaml",
  "services.yaml",
  "bookmarks.yaml",
  "widgets.yaml",
  "custom.css",
  "custom.js",
];

function sha256(buffer) {
  const hashSum = createHash("sha256");
  hashSum.update(buffer);
  return hashSum.digest("hex");
}

export function computeConfigHash() {
  const hashes = CONFIG_FILES.map((config) => {
    checkAndCopyConfig(config);
    const configYaml = join(CONF_DIR, config);
    return sha256(readFileSync(configYaml, "utf8"));
  });

  // set to date by docker entrypoint, will force revalidation between restarts/recreates
  const buildTime = process.env.HOMEPAGE_BUILDTIME?.length ? process.env.HOMEPAGE_BUILDTIME : "";

  return sha256(hashes.join("") + buildTime);
}
