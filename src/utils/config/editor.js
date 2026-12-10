import { promises as fs } from "fs";
import path from "path";

import { isMap, isPair, isScalar, isSeq, parseDocument, YAMLMap, YAMLSeq } from "yaml";

import checkAndCopyConfig, { CONF_DIR } from "utils/config/config";
import { invalidateDashboardData } from "utils/config/dashboard";
import { computeConfigHash } from "utils/config/hash";
import { loadYaml } from "utils/config/yaml";
import themes from "utils/styles/themes";

const ALLOWED_FILES = new Set(["bookmarks.yaml", "services.yaml", "settings.yaml"]);
const ALLOWED_TARGETS = new Set(["", "_blank", "_self", "_top", "_parent"]);
const ALLOWED_THEMES = new Set(["", "light", "dark"]);
const ALLOWED_COLORS = new Set(["", ...Object.keys(themes)]);
const ALLOWED_BLURS = new Set(["", "xs", "sm", "md", "lg", "xl", "2xl", "3xl"]);
const ALLOWED_SEARCH_PROVIDERS = new Set(["", "google", "duckduckgo", "bing", "baidu", "brave"]);
const ALLOWED_TOP_BAR_STYLES = new Set(["bento", "clock", "compact", "flat"]);
const ALLOWED_CARD_THEMES = new Set(["glass", "solid", "transparent", "dark"]);
const ALLOWED_RESOURCE_STYLES = new Set(["default", "capsule", "ring", "neon"]);
const ALLOWED_BUBBLE_PALETTES = new Set(["pastel", "aurora", "sunset", "mono"]);
const ALLOWED_LAYOUT_STYLES = new Set(["", "row", "column"]);
const BACKUP_FILE_RE = /^(bookmarks|services|settings)\.yaml\.(\d{8}-\d{6}-\d{3})\.bak$/;

export const DEFAULT_CUSTOM_APPEARANCE = {
  top_bar_style: "bento",
  card_theme: "glass",
  resource_style: "default",
  header_opacity: 0.52,
  card_opacity: 0.65,
  bg_blur: 16,
  bg_overlay: 0.2,
  datetime_gap: 48,
  bubble_enabled: true,
  bubble_count: 50,
  bubble_speed: 0.3,
  bubble_size: 75,
  bubble_opacity: 0.5,
  bubble_palette: "pastel",
};

const BOOKMARK_FIELDS = ["icon", "abbr", "href", "description", "target"];
const SERVICE_SCALAR_FIELDS = [
  "icon",
  "href",
  "description",
  "server",
  "container",
  "ping",
  "siteMonitor",
  "target",
  "weight",
];
const DEFAULT_MAX_BACKUPS = 10;

const fileLocks = new Map();

export class EditorError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "EditorError";
    this.statusCode = statusCode;
  }
}

function withFileLock(filePath, task) {
  const previous = fileLocks.get(filePath) || Promise.resolve();
  const next = previous.then(task, task);
  const cleanup = next.finally(() => {
    if (fileLocks.get(filePath) === cleanup) {
      fileLocks.delete(filePath);
    }
  });
  fileLocks.set(filePath, cleanup);
  return next;
}

function getConfigDir(overrideDir) {
  return overrideDir || CONF_DIR;
}

function getMaxBackups(overrideMax) {
  if (typeof overrideMax === "number" && overrideMax >= 1) {
    return overrideMax;
  }
  const envVal = parseInt(process.env.WEB_EDIT_MAX_BACKUPS || "", 10);
  if (Number.isInteger(envVal) && envVal >= 1) {
    return envVal;
  }
  return DEFAULT_MAX_BACKUPS;
}

function formatBackupTimestamp(date = new Date()) {
  const pad = (n, len = 2) => String(n).padStart(len, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(
    date.getMinutes(),
  )}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;
}

function formatDisplayTimestamp(ts) {
  const m = ts.match(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-(\d{3})$/);
  if (!m) return ts;
  return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}`;
}

function assertAllowedFilename(filename) {
  if (!ALLOWED_FILES.has(filename)) {
    throw new EditorError(`Unsupported config file: ${filename}`, 400);
  }
}

function kindToFilename(kind) {
  if (kind === "bookmarks" || kind === "bookmark") return "bookmarks.yaml";
  if (kind === "services" || kind === "service") return "services.yaml";
  throw new EditorError(`不支持的配置类型: ${kind}`, 400);
}

function normalizeString(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function validateName(value, label) {
  const trimmed = normalizeString(value);
  if (!trimmed) {
    throw new EditorError(`${label}不能为空`, 400);
  }
  if (trimmed.length > 200) {
    throw new EditorError(`${label}长度不能超过 200 个字符`, 400);
  }
  if (/[\r\n\0]/.test(trimmed)) {
    throw new EditorError(`${label}不能包含换行符`, 400);
  }
  return trimmed;
}

function validateUrl(value, { required = false, allowHash = false, allowRelative = false, label = "链接地址" } = {}) {
  const trimmed = normalizeString(value);
  if (!trimmed) {
    if (required) {
      throw new EditorError(`${label}不能为空`, 400);
    }
    return "";
  }
  if (/[\r\n\0]/.test(trimmed)) {
    throw new EditorError(`${label}不能包含换行符`, 400);
  }
  if (allowHash && trimmed === "#") {
    return "#";
  }
  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  if (/\{\{HOMEPAGE_(VAR|FILE)_[A-Z0-9_]+\}\}/.test(trimmed)) {
    return trimmed;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new EditorError(`${label}格式无效，请以 http:// 或 https:// 开头`, 400);
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new EditorError(`${label}仅支持 http:// 或 https:// 协议`, 400);
  }
  return trimmed;
}

function validateOptionalText(value, label, maxLen = 500) {
  const trimmed = normalizeString(value);
  if (!trimmed) return "";
  if (trimmed.length > maxLen) {
    throw new EditorError(`${label}长度不能超过 ${maxLen} 个字符`, 400);
  }
  if (/[\r\n\0]/.test(trimmed)) {
    throw new EditorError(`${label}不能包含换行符`, 400);
  }
  return trimmed;
}

function validateTarget(value) {
  const trimmed = normalizeString(value);
  if (!ALLOWED_TARGETS.has(trimmed)) {
    throw new EditorError("打开方式无效", 400);
  }
  return trimmed;
}

function validateWeight(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new EditorError("排序权重必须为整数", 400);
  }
  return num;
}

function validateGroupPath(groupPath, fallbackGroup) {
  if (Array.isArray(groupPath) && groupPath.length > 0) {
    return groupPath.map((seg) => validateName(seg, "分组名称"));
  }
  if (fallbackGroup !== undefined && fallbackGroup !== null) {
    return [validateName(fallbackGroup, "分组名称")];
  }
  throw new EditorError("分组名称不能为空", 400);
}

function validateRawGroupPath(groupPath, fallbackGroup) {
  if (Array.isArray(groupPath) && groupPath.length > 0) {
    const segs = groupPath.map((seg) => String(seg ?? ""));
    if (segs.some((s) => !s.trim())) {
      throw new EditorError("原分组路径无效", 400);
    }
    return segs;
  }
  if (fallbackGroup !== undefined && fallbackGroup !== null && String(fallbackGroup).trim()) {
    return [String(fallbackGroup)];
  }
  throw new EditorError("原分组名称不能为空", 400);
}

function getPairKeyString(pair) {
  if (!isPair(pair)) return "";
  if (isScalar(pair.key)) return String(pair.key.value ?? "");
  return String(pair.key ?? "");
}

function getScalarValue(node) {
  if (isScalar(node)) {
    return node.value;
  }
  return undefined;
}

function findMapPair(mapNode, key) {
  if (!isMap(mapNode)) return null;
  return mapNode.items.find((pair) => getPairKeyString(pair) === key) || null;
}

function getMapScalarString(mapNode, key) {
  const pair = findMapPair(mapNode, key);
  if (!pair) return "";
  const val = getScalarValue(pair.value);
  if (val === undefined || val === null) return "";
  return String(val);
}

function getMapBoolean(mapNode, key, fallback = false) {
  const pair = findMapPair(mapNode, key);
  if (!pair) return fallback;
  const val = getScalarValue(pair.value);
  if (typeof val === "boolean") return val;
  if (val === "true") return true;
  if (val === "false") return false;
  return fallback;
}

function setOrDeleteScalar(doc, mapNode, key, value) {
  const existingPair = findMapPair(mapNode, key);
  const isEmpty = value === "" || value === null || value === undefined;

  if (isEmpty) {
    if (!existingPair) return;
    const idx = mapNode.items.indexOf(existingPair);
    if (idx > -1) {
      const orphanedCommentBefore = existingPair.key?.commentBefore;
      mapNode.items.splice(idx, 1);
      if (orphanedCommentBefore) {
        const nextPair = mapNode.items[idx];
        if (nextPair?.key) {
          nextPair.key.commentBefore = nextPair.key.commentBefore
            ? `${orphanedCommentBefore}\n${nextPair.key.commentBefore}`
            : orphanedCommentBefore;
        } else {
          mapNode.comment = mapNode.comment ? `${mapNode.comment}\n${orphanedCommentBefore}` : orphanedCommentBefore;
        }
      }
    }
    return;
  }

  if (existingPair) {
    if (isScalar(existingPair.value)) {
      existingPair.value.value = value;
      return;
    }
    const replacement = doc.createNode(value);
    if (existingPair.value?.comment) replacement.comment = existingPair.value.comment;
    if (existingPair.value?.commentBefore) replacement.commentBefore = existingPair.value.commentBefore;
    existingPair.value = replacement;
    return;
  }

  mapNode.add(doc.createPair(key, value));
}

function updatePairKeyName(doc, pair, newName) {
  if (!pair) return;
  if (isScalar(pair.key)) {
    pair.key.value = newName;
    return;
  }
  const replacement = doc.createNode(newName);
  if (pair.key?.commentBefore) replacement.commentBefore = pair.key.commentBefore;
  if (pair.key?.comment) replacement.comment = pair.key.comment;
  pair.key = replacement;
}

function updateEntryKeyName(doc, entryMap, newName) {
  updatePairKeyName(doc, entryMap.items[0], newName);
}

function ensureRootSeq(doc) {
  if (!doc.contents) {
    const seq = new YAMLSeq();
    doc.contents = seq;
    return seq;
  }
  if (!isSeq(doc.contents)) {
    throw new EditorError("YAML 根节点必须为列表结构", 400);
  }
  return doc.contents;
}

function ensureRootMap(doc) {
  if (!doc.contents) {
    const map = new YAMLMap();
    doc.contents = map;
    return map;
  }
  if (!isMap(doc.contents)) {
    throw new EditorError("settings.yaml 根节点必须为对象结构", 400);
  }
  return doc.contents;
}

function findGroupPairInSeq(seq, groupName) {
  for (let i = 0; i < seq.items.length; i += 1) {
    const item = seq.items[i];
    if (isMap(item) && item.items.length > 0) {
      const pair = item.items[0];
      if (getPairKeyString(pair) === groupName) {
        return { index: i, mapNode: item, pair };
      }
    }
  }
  return null;
}

function findGroupByPath(rootSeq, groupPath, { createIfMissing = false, doc = null } = {}) {
  let currentSeq = rootSeq;
  const trail = [];

  for (let depth = 0; depth < groupPath.length; depth += 1) {
    const segment = groupPath[depth];
    let match = findGroupPairInSeq(currentSeq, segment);

    if (!match) {
      if (!createIfMissing || !doc) {
        return null;
      }
      const newGroupSeq = new YAMLSeq();
      const newGroupMap = new YAMLMap();
      newGroupMap.add(doc.createPair(segment, newGroupSeq));
      if (currentSeq.items.length > 0 && depth === 0) {
        newGroupMap.spaceBefore = true;
      }
      currentSeq.items.push(newGroupMap);
      match = {
        index: currentSeq.items.length - 1,
        mapNode: newGroupMap,
        pair: newGroupMap.items[0],
      };
    }

    if (!isSeq(match.pair.value)) {
      if (match.pair.value === null || match.pair.value === undefined) {
        match.pair.value = new YAMLSeq();
      } else {
        throw new EditorError(`分组 "${segment}" 的 YAML 结构不是列表，无法操作`, 400);
      }
    }

    trail.push({ parentSeq: currentSeq, groupNode: match.mapNode, groupSeq: match.pair.value, name: segment });
    currentSeq = match.pair.value;
  }

  return { groupSeq: currentSeq, trail };
}

function pruneEmptyGroupTrail(trail) {
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const { parentSeq, groupNode, groupSeq } = trail[i];
    if (groupSeq.items.length === 0) {
      const idx = parentSeq.items.indexOf(groupNode);
      if (idx > -1) {
        parentSeq.items.splice(idx, 1);
      }
    } else {
      break;
    }
  }
}

function locateItemInGroupSeq(groupSeq, { itemIndex, originalName, expectedKind }) {
  const isKindMatch = (pair) => {
    if (expectedKind === "service") {
      return !isSeq(pair.value);
    }
    return true;
  };

  if (Number.isInteger(itemIndex) && itemIndex >= 0 && itemIndex < groupSeq.items.length) {
    const candidate = groupSeq.items[itemIndex];
    if (isMap(candidate) && candidate.items.length > 0) {
      const pair = candidate.items[0];
      const keyName = getPairKeyString(pair);
      if (isKindMatch(pair) && (!originalName || keyName === originalName)) {
        return { index: itemIndex, entryMap: candidate, pair };
      }
    }
  }

  if (originalName) {
    for (let i = 0; i < groupSeq.items.length; i += 1) {
      const candidate = groupSeq.items[i];
      if (isMap(candidate) && candidate.items.length > 0) {
        const pair = candidate.items[0];
        if (isKindMatch(pair) && getPairKeyString(pair) === originalName) {
          return { index: i, entryMap: candidate, pair };
        }
      }
    }
  }

  return null;
}

function validateSerializedYaml(filename, yamlText) {
  const reparsedDoc = parseDocument(yamlText);
  if (reparsedDoc.errors && reparsedDoc.errors.length > 0) {
    throw new EditorError(`YAML 语法校验失败: ${reparsedDoc.errors[0].message}`, 500);
  }

  let parsed;
  try {
    parsed = loadYaml(yamlText);
  } catch (err) {
    throw new EditorError(`原版 YAML 解析校验失败: ${err.message}`, 500);
  }

  if (parsed === undefined || parsed === null) {
    return;
  }

  if (filename === "settings.yaml") {
    if (typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new EditorError("settings.yaml 根节点必须为对象", 500);
    }
    return;
  }

  if (!Array.isArray(parsed)) {
    throw new EditorError(`${filename} 根节点必须为数组`, 500);
  }

  if (filename === "bookmarks.yaml") {
    for (const group of parsed) {
      if (!group || typeof group !== "object" || Array.isArray(group)) {
        throw new EditorError("bookmarks.yaml 分组格式非法", 500);
      }
      const groupKeys = Object.keys(group);
      if (groupKeys.length === 0) {
        throw new EditorError("bookmarks.yaml 存在空分组对象", 500);
      }
      const entries = group[groupKeys[0]];
      if (!Array.isArray(entries)) {
        throw new EditorError(`书签分组 "${groupKeys[0]}" 的内容必须为列表`, 500);
      }
      for (const entry of entries) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          throw new EditorError("bookmarks.yaml 书签条目格式非法", 500);
        }
        const entryName = Object.keys(entry)[0];
        const propsList = entry[entryName];
        if (!Array.isArray(propsList) || !propsList[0] || typeof propsList[0] !== "object") {
          throw new EditorError(`书签 "${entryName}" 必须为单元素配置列表`, 500);
        }
      }
    }
  } else if (filename === "services.yaml") {
    const validateServiceGroup = (groupObj) => {
      if (!groupObj || typeof groupObj !== "object" || Array.isArray(groupObj)) {
        throw new EditorError("services.yaml 分组格式非法", 500);
      }
      const groupKeys = Object.keys(groupObj);
      if (groupKeys.length === 0) {
        throw new EditorError("services.yaml 存在空分组对象", 500);
      }
      const entries = groupObj[groupKeys[0]];
      if (!Array.isArray(entries)) {
        throw new EditorError(`服务分组 "${groupKeys[0]}" 的内容必须为列表`, 500);
      }
      for (const entry of entries) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          throw new EditorError("services.yaml 服务条目格式非法", 500);
        }
        const entryName = Object.keys(entry)[0];
        const entryVal = entry[entryName];
        if (Array.isArray(entryVal)) {
          validateServiceGroup({ [entryName]: entryVal });
        } else if (!entryVal || typeof entryVal !== "object") {
          throw new EditorError(`服务 "${entryName}" 配置不能为空`, 500);
        }
      }
    };
    for (const group of parsed) {
      validateServiceGroup(group);
    }
  }
}

async function createAndRotateBackup(confDir, filename, maxBackups) {
  const sourcePath = path.join(confDir, filename);
  const backupsDir = path.join(confDir, "backups");
  await fs.mkdir(backupsDir, { recursive: true });

  const backupName = `${filename}.${formatBackupTimestamp()}.bak`;
  const backupPath = path.join(backupsDir, backupName);
  await fs.copyFile(sourcePath, backupPath);

  const prefix = `${filename}.`;
  const allEntries = await fs.readdir(backupsDir);
  const matching = allEntries.filter((name) => name.startsWith(prefix) && name.endsWith(".bak"));

  if (matching.length > maxBackups) {
    const withStats = await Promise.all(
      matching.map(async (name) => {
        const fullPath = path.join(backupsDir, name);
        const stat = await fs.stat(fullPath);
        return { name, fullPath, mtimeMs: stat.mtimeMs };
      }),
    );
    withStats.sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
    const toRemove = withStats.slice(maxBackups);
    await Promise.all(toRemove.map((item) => fs.unlink(item.fullPath).catch(() => {})));
  }

  return backupName;
}

async function writeFileSafely(targetPath, content) {
  const dir = path.dirname(targetPath);
  const base = path.basename(targetPath);
  const tmpPath = path.join(dir, `.${base}.tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`);

  try {
    await fs.writeFile(tmpPath, content, "utf8");
    try {
      await fs.rename(tmpPath, targetPath);
    } catch (renameErr) {
      if (renameErr?.code === "EPERM" || renameErr?.code === "EACCES" || renameErr?.code === "EXDEV") {
        await fs.copyFile(tmpPath, targetPath);
        await fs.unlink(tmpPath).catch(() => {});
      } else {
        throw renameErr;
      }
    }
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    throw err;
  }
}

async function mutateYamlConfig(filename, mutator, options = {}) {
  assertAllowedFilename(filename);
  const confDir = getConfigDir(options.confDir);
  if (!options.confDir) {
    checkAndCopyConfig(filename);
  }
  const targetPath = path.join(confDir, filename);
  const maxBackups = getMaxBackups(options.maxBackups);

  return withFileLock(targetPath, async () => {
    const rawContent = await fs.readFile(targetPath, "utf8");
    const doc = parseDocument(rawContent);
    if (doc.errors && doc.errors.length > 0) {
      throw new EditorError(`现有 ${filename} 存在语法错误，无法编辑: ${doc.errors[0].message}`, 400);
    }

    const result = mutator(doc);

    const nextContent = doc.toString({ lineWidth: 0 });
    validateSerializedYaml(filename, nextContent);

    const backupFile = await createAndRotateBackup(confDir, filename, maxBackups);
    await writeFileSafely(targetPath, nextContent);

    if (!options.skipCacheInvalidation) {
      invalidateDashboardData();
    }

    const hash = options.skipHash ? null : computeConfigHash();
    return { backupFile, hash, result };
  });
}

function validateBookmarkPayload(input) {
  if (!input || typeof input !== "object") {
    throw new EditorError("请求体格式无效", 400);
  }
  const group = validateName(input.group, "分组名称");
  const name = validateName(input.name, "书签名称");
  const href = validateUrl(input.href, { required: true, allowHash: false, label: "链接地址" });
  const icon = validateOptionalText(input.icon, "图标", 500);
  const abbr = validateOptionalText(input.abbr, "缩写", 20);
  const description = validateOptionalText(input.description, "描述", 300);
  const target = validateTarget(input.target);

  return { group, name, href, icon, abbr, description, target };
}

function validateServicePayload(input) {
  if (!input || typeof input !== "object") {
    throw new EditorError("请求体格式无效", 400);
  }
  const groupPath = validateGroupPath(input.groupPath, input.group);
  const name = validateName(input.name, "服务名称");
  const href = validateUrl(input.href, { required: false, allowHash: true, label: "链接地址" });
  const icon = validateOptionalText(input.icon, "图标", 500);
  const description = validateOptionalText(input.description, "描述", 300);
  const server = validateOptionalText(input.server, "Docker Server", 120);
  const container = validateOptionalText(input.container, "容器名称", 120);
  const ping = validateOptionalText(input.ping, "Ping 地址", 300);
  const siteMonitor = validateUrl(input.siteMonitor, { required: false, allowHash: false, label: "站点监控地址" });
  const target = validateTarget(input.target);
  const weight = validateWeight(input.weight);

  return {
    groupPath,
    name,
    href,
    icon,
    description,
    server,
    container,
    ping,
    siteMonitor,
    target,
    weight,
  };
}

export async function getEditableBookmarks(options = {}) {
  const confDir = getConfigDir(options.confDir);
  if (!options.confDir) {
    checkAndCopyConfig("bookmarks.yaml");
  }
  const filePath = path.join(confDir, "bookmarks.yaml");
  const rawContent = await fs.readFile(filePath, "utf8");
  const doc = parseDocument(rawContent);
  if (doc.errors && doc.errors.length > 0) {
    throw new EditorError(`bookmarks.yaml 语法错误: ${doc.errors[0].message}`, 400);
  }
  if (!doc.contents || !isSeq(doc.contents)) {
    return { groups: [] };
  }

  const groups = [];
  doc.contents.items.forEach((groupNode, groupIndex) => {
    if (!isMap(groupNode) || groupNode.items.length === 0) return;
    const groupPair = groupNode.items[0];
    const groupName = getPairKeyString(groupPair);
    const items = [];

    if (isSeq(groupPair.value)) {
      groupPair.value.items.forEach((entryNode, itemIndex) => {
        if (!isMap(entryNode) || entryNode.items.length === 0) return;
        const entryPair = entryNode.items[0];
        const entryName = getPairKeyString(entryPair);
        const propsMap = isSeq(entryPair.value) && isMap(entryPair.value.items[0]) ? entryPair.value.items[0] : null;

        items.push({
          itemIndex,
          name: entryName,
          href: getMapScalarString(propsMap, "href"),
          icon: getMapScalarString(propsMap, "icon"),
          abbr: getMapScalarString(propsMap, "abbr"),
          description: getMapScalarString(propsMap, "description"),
          target: getMapScalarString(propsMap, "target"),
        });
      });
    }

    groups.push({
      groupIndex,
      name: groupName,
      path: [groupName],
      items,
    });
  });

  return { groups };
}

function extractServiceWidgetInfo(serviceMap) {
  const types = [];
  if (!isMap(serviceMap)) return { hasWidget: false, widgetTypes: types };

  const singleWidgetPair = findMapPair(serviceMap, "widget");
  if (singleWidgetPair && isMap(singleWidgetPair.value)) {
    const type = getMapScalarString(singleWidgetPair.value, "type");
    types.push(type || "widget");
  }

  const widgetsPair = findMapPair(serviceMap, "widgets");
  if (widgetsPair && isSeq(widgetsPair.value)) {
    widgetsPair.value.items.forEach((w) => {
      if (isMap(w)) {
        const type = getMapScalarString(w, "type");
        types.push(type || "widget");
      }
    });
  }

  return { hasWidget: types.length > 0, widgetTypes: types };
}

function parseEditableServiceGroupSeq(seq, parentPath = []) {
  const items = [];
  const subgroups = [];

  seq.items.forEach((entryNode, itemIndex) => {
    if (!isMap(entryNode) || entryNode.items.length === 0) return;
    const entryPair = entryNode.items[0];
    const entryName = getPairKeyString(entryPair);

    if (isSeq(entryPair.value)) {
      const subPath = [...parentPath, entryName];
      const parsedSub = parseEditableServiceGroupSeq(entryPair.value, subPath);
      subgroups.push({
        name: entryName,
        path: subPath,
        items: parsedSub.items,
        groups: parsedSub.groups,
      });
    } else if (isMap(entryPair.value)) {
      const propsMap = entryPair.value;
      const { hasWidget, widgetTypes } = extractServiceWidgetInfo(propsMap);
      items.push({
        itemIndex,
        name: entryName,
        href: getMapScalarString(propsMap, "href"),
        icon: getMapScalarString(propsMap, "icon"),
        description: getMapScalarString(propsMap, "description"),
        server: getMapScalarString(propsMap, "server"),
        container: getMapScalarString(propsMap, "container"),
        ping: getMapScalarString(propsMap, "ping"),
        siteMonitor: getMapScalarString(propsMap, "siteMonitor"),
        target: getMapScalarString(propsMap, "target"),
        weight: getMapScalarString(propsMap, "weight"),
        hasWidget,
        widgetTypes,
      });
    }
  });

  return { items, groups: subgroups };
}

export async function getEditableServices(options = {}) {
  const confDir = getConfigDir(options.confDir);
  if (!options.confDir) {
    checkAndCopyConfig("services.yaml");
  }
  const filePath = path.join(confDir, "services.yaml");
  const rawContent = await fs.readFile(filePath, "utf8");
  const doc = parseDocument(rawContent);
  if (doc.errors && doc.errors.length > 0) {
    throw new EditorError(`services.yaml 语法错误: ${doc.errors[0].message}`, 400);
  }
  if (!doc.contents || !isSeq(doc.contents)) {
    return { groups: [] };
  }

  const groups = [];
  doc.contents.items.forEach((groupNode, groupIndex) => {
    if (!isMap(groupNode) || groupNode.items.length === 0) return;
    const groupPair = groupNode.items[0];
    const groupName = getPairKeyString(groupPair);
    if (!isSeq(groupPair.value)) {
      groups.push({ groupIndex, name: groupName, path: [groupName], items: [], groups: [] });
      return;
    }
    const parsed = parseEditableServiceGroupSeq(groupPair.value, [groupName]);
    groups.push({
      groupIndex,
      name: groupName,
      path: [groupName],
      items: parsed.items,
      groups: parsed.groups,
    });
  });

  return { groups };
}

export async function addBookmark(payload, options = {}) {
  const data = validateBookmarkPayload(payload);

  return mutateYamlConfig(
    "bookmarks.yaml",
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const { groupSeq } = findGroupByPath(rootSeq, [data.group], { createIfMissing: true, doc });

      const propsMap = new YAMLMap();
      BOOKMARK_FIELDS.forEach((field) => {
        if (data[field]) {
          propsMap.add(doc.createPair(field, data[field]));
        }
      });

      const propsSeq = new YAMLSeq();
      propsSeq.items.push(propsMap);

      const entryMap = new YAMLMap();
      entryMap.add(doc.createPair(data.name, propsSeq));
      groupSeq.items.push(entryMap);

      return { group: data.group, name: data.name, itemIndex: groupSeq.items.length - 1 };
    },
    options,
  );
}

export async function updateBookmark(payload, options = {}) {
  const data = validateBookmarkPayload(payload);
  const originalGroup = validateRawGroupPath(null, payload.originalGroup ?? data.group)[0];
  const originalName = payload.originalName !== undefined ? String(payload.originalName) : "";
  const itemIndex = Number.isInteger(payload.itemIndex) ? payload.itemIndex : -1;

  return mutateYamlConfig(
    "bookmarks.yaml",
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const source = findGroupByPath(rootSeq, [originalGroup]);
      if (!source) {
        throw new EditorError(`未找到书签分组 "${originalGroup}"`, 404);
      }

      const located = locateItemInGroupSeq(source.groupSeq, {
        itemIndex,
        originalName,
        expectedKind: "bookmark",
      });
      if (!located) {
        throw new EditorError(`未在分组 "${originalGroup}" 中找到目标书签`, 404);
      }

      const { index, entryMap, pair } = located;
      if (getPairKeyString(pair) !== data.name) {
        updateEntryKeyName(doc, entryMap, data.name);
      }

      if (!isSeq(pair.value)) {
        pair.value = new YAMLSeq();
      }
      if (!isMap(pair.value.items[0])) {
        pair.value.items[0] = new YAMLMap();
      }
      const propsMap = pair.value.items[0];
      BOOKMARK_FIELDS.forEach((field) => {
        setOrDeleteScalar(doc, propsMap, field, data[field]);
      });

      let finalIndex = index;
      if (data.group !== originalGroup) {
        source.groupSeq.items.splice(index, 1);
        pruneEmptyGroupTrail(source.trail);
        const target = findGroupByPath(rootSeq, [data.group], { createIfMissing: true, doc });
        target.groupSeq.items.push(entryMap);
        finalIndex = target.groupSeq.items.length - 1;
      }

      return { group: data.group, name: data.name, itemIndex: finalIndex };
    },
    options,
  );
}

export async function deleteBookmark(payload, options = {}) {
  if (!payload || typeof payload !== "object") {
    throw new EditorError("请求体格式无效", 400);
  }
  const group = validateRawGroupPath(null, payload.group)[0];
  const originalName = payload.name !== undefined ? String(payload.name) : "";
  const itemIndex = Number.isInteger(payload.itemIndex) ? payload.itemIndex : -1;

  if (itemIndex < 0 && !originalName) {
    throw new EditorError("必须提供要删除的书签定位信息", 400);
  }

  return mutateYamlConfig(
    "bookmarks.yaml",
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const source = findGroupByPath(rootSeq, [group]);
      if (!source) {
        throw new EditorError(`未找到书签分组 "${group}"`, 404);
      }

      const located = locateItemInGroupSeq(source.groupSeq, {
        itemIndex,
        originalName,
        expectedKind: "bookmark",
      });
      if (!located) {
        throw new EditorError(`未在分组 "${group}" 中找到目标书签`, 404);
      }

      const deletedName = getPairKeyString(located.pair);
      source.groupSeq.items.splice(located.index, 1);
      pruneEmptyGroupTrail(source.trail);

      return { group, deletedName };
    },
    options,
  );
}

export async function addService(payload, options = {}) {
  const data = validateServicePayload(payload);

  return mutateYamlConfig(
    "services.yaml",
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const { groupSeq } = findGroupByPath(rootSeq, data.groupPath, { createIfMissing: true, doc });

      const propsMap = new YAMLMap();
      SERVICE_SCALAR_FIELDS.forEach((field) => {
        const val = data[field];
        if (val !== "" && val !== null && val !== undefined) {
          propsMap.add(doc.createPair(field, val));
        }
      });

      if (propsMap.items.length === 0) {
        propsMap.add(doc.createPair("href", "#"));
      }

      const entryMap = new YAMLMap();
      entryMap.add(doc.createPair(data.name, propsMap));
      groupSeq.items.push(entryMap);

      return { groupPath: data.groupPath, name: data.name, itemIndex: groupSeq.items.length - 1 };
    },
    options,
  );
}

export async function updateService(payload, options = {}) {
  const data = validateServicePayload(payload);
  const originalGroupPath = validateRawGroupPath(payload.originalGroupPath, payload.originalGroup ?? data.groupPath[0]);
  const originalName = payload.originalName !== undefined ? String(payload.originalName) : "";
  const itemIndex = Number.isInteger(payload.itemIndex) ? payload.itemIndex : -1;

  return mutateYamlConfig(
    "services.yaml",
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const source = findGroupByPath(rootSeq, originalGroupPath);
      if (!source) {
        throw new EditorError(`未找到服务分组 "${originalGroupPath.join(" / ")}"`, 404);
      }

      const located = locateItemInGroupSeq(source.groupSeq, {
        itemIndex,
        originalName,
        expectedKind: "service",
      });
      if (!located) {
        throw new EditorError(
          `未在 services.yaml 中找到该服务（如为 Docker/Kubernetes 自动发现的服务，请直接修改容器标签）`,
          404,
        );
      }

      const { index, entryMap, pair } = located;
      if (getPairKeyString(pair) !== data.name) {
        updateEntryKeyName(doc, entryMap, data.name);
      }

      if (!isMap(pair.value)) {
        pair.value = new YAMLMap();
      }
      const propsMap = pair.value;
      SERVICE_SCALAR_FIELDS.forEach((field) => {
        setOrDeleteScalar(doc, propsMap, field, data[field]);
      });

      if (propsMap.items.length === 0) {
        propsMap.add(doc.createPair("href", "#"));
      }

      let finalIndex = index;
      const sameGroup =
        originalGroupPath.length === data.groupPath.length &&
        originalGroupPath.every((seg, i) => seg === data.groupPath[i]);

      if (!sameGroup) {
        source.groupSeq.items.splice(index, 1);
        pruneEmptyGroupTrail(source.trail);
        const target = findGroupByPath(rootSeq, data.groupPath, { createIfMissing: true, doc });
        target.groupSeq.items.push(entryMap);
        finalIndex = target.groupSeq.items.length - 1;
      }

      return { groupPath: data.groupPath, name: data.name, itemIndex: finalIndex };
    },
    options,
  );
}

export async function deleteService(payload, options = {}) {
  if (!payload || typeof payload !== "object") {
    throw new EditorError("请求体格式无效", 400);
  }
  const groupPath = validateRawGroupPath(payload.groupPath, payload.group);
  const originalName = payload.name !== undefined ? String(payload.name) : "";
  const itemIndex = Number.isInteger(payload.itemIndex) ? payload.itemIndex : -1;

  if (itemIndex < 0 && !originalName) {
    throw new EditorError("必须提供要删除的服务定位信息", 400);
  }

  return mutateYamlConfig(
    "services.yaml",
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const source = findGroupByPath(rootSeq, groupPath);
      if (!source) {
        throw new EditorError(`未找到服务分组 "${groupPath.join(" / ")}"`, 404);
      }

      const located = locateItemInGroupSeq(source.groupSeq, {
        itemIndex,
        originalName,
        expectedKind: "service",
      });
      if (!located) {
        throw new EditorError(
          `未在 services.yaml 中找到该服务（如为 Docker/Kubernetes 自动发现的服务，请直接修改容器标签）`,
          404,
        );
      }

      const deletedName = getPairKeyString(located.pair);
      source.groupSeq.items.splice(located.index, 1);
      pruneEmptyGroupTrail(source.trail);

      return { groupPath, deletedName };
    },
    options,
  );
}

// ============================================================
// Group Management (Add / Rename / Delete / Reorder)
// ============================================================

async function syncSettingsLayoutForGroupRename(oldName, newName, options = {}) {
  const confDir = getConfigDir(options.confDir);
  const settingsPath = path.join(confDir, "settings.yaml");
  try {
    const raw = await fs.readFile(settingsPath, "utf8");
    const doc = parseDocument(raw);
    const rootMap = isMap(doc.contents) ? doc.contents : null;
    const layoutPair = findMapPair(rootMap, "layout");
    if (!layoutPair || !isMap(layoutPair.value)) return false;
    const existing = findMapPair(layoutPair.value, oldName);
    if (!existing || findMapPair(layoutPair.value, newName)) return false;
  } catch {
    return false;
  }

  await mutateYamlConfig(
    "settings.yaml",
    (doc) => {
      const rootMap = ensureRootMap(doc);
      const layoutPair = findMapPair(rootMap, "layout");
      if (layoutPair && isMap(layoutPair.value)) {
        const existing = findMapPair(layoutPair.value, oldName);
        if (existing && !findMapPair(layoutPair.value, newName)) {
          updatePairKeyName(doc, existing, newName);
        }
      }
      return { renamedLayout: true };
    },
    { ...options, skipHash: true },
  );
  return true;
}

async function syncSettingsLayoutForGroupOrder(orderedNames, options = {}) {
  const confDir = getConfigDir(options.confDir);
  const settingsPath = path.join(confDir, "settings.yaml");
  let needsSync = false;
  try {
    const raw = await fs.readFile(settingsPath, "utf8");
    const doc = parseDocument(raw);
    const layoutPair = findMapPair(isMap(doc.contents) ? doc.contents : null, "layout");
    if (layoutPair && isMap(layoutPair.value)) {
      const nameSet = new Set(orderedNames);
      const matchingKeys = layoutPair.value.items.map(getPairKeyString).filter((k) => nameSet.has(k));
      if (matchingKeys.length > 1) {
        needsSync = true;
      }
    }
  } catch {
    return false;
  }

  if (!needsSync) return false;

  await mutateYamlConfig(
    "settings.yaml",
    (doc) => {
      const rootMap = ensureRootMap(doc);
      const layoutPair = findMapPair(rootMap, "layout");
      if (!layoutPair || !isMap(layoutPair.value)) return { reorderedLayout: false };

      const layoutMap = layoutPair.value;
      const nameSet = new Set(orderedNames);
      const matchingByName = new Map();
      const matchingPositions = [];

      layoutMap.items.forEach((pair, idx) => {
        const key = getPairKeyString(pair);
        if (nameSet.has(key)) {
          matchingByName.set(key, pair);
          matchingPositions.push(idx);
        }
      });

      const reorderedPairs = [];
      for (const name of orderedNames) {
        if (matchingByName.has(name)) {
          reorderedPairs.push(matchingByName.get(name));
          matchingByName.delete(name);
        }
      }
      for (const pair of matchingByName.values()) {
        reorderedPairs.push(pair);
      }

      matchingPositions.forEach((pos, i) => {
        layoutMap.items[pos] = reorderedPairs[i];
      });

      return { reorderedLayout: true };
    },
    { ...options, skipHash: true },
  );
  return true;
}

export async function addGroup(kind, payload, options = {}) {
  const filename = kindToFilename(kind);
  const name = validateName(payload?.name, "分组名称");
  const icon = validateOptionalText(payload?.icon, "分组图标", 500);
  const style = normalizeString(payload?.style);
  if (!ALLOWED_LAYOUT_STYLES.has(style)) {
    throw new EditorError("分组排版方式仅支持 row 或 column", 400);
  }
  let columns = null;
  if (payload?.columns !== undefined && payload?.columns !== null && String(payload.columns).trim() !== "") {
    const num = Number(payload.columns);
    if (!Number.isInteger(num) || num < 1 || num > 8) {
      throw new EditorError("分组列数必须为 1-8 之间的整数", 400);
    }
    columns = num;
  }

  const outcome = await mutateYamlConfig(
    filename,
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      if (findGroupPairInSeq(rootSeq, name)) {
        throw new EditorError(`分组 "${name}" 已存在`, 409);
      }
      const newGroupSeq = new YAMLSeq();
      const newGroupMap = new YAMLMap();
      newGroupMap.add(doc.createPair(name, newGroupSeq));
      if (rootSeq.items.length > 0) {
        newGroupMap.spaceBefore = true;
      }
      rootSeq.items.push(newGroupMap);
      return { name, groupIndex: rootSeq.items.length - 1 };
    },
    options,
  );

  if (icon || style || columns !== null) {
    await updateGroupLayoutInSettings(name, { icon, style, columns }, { ...options, skipHash: true });
    const finalHash = options.skipHash ? null : computeConfigHash();
    return { ...outcome, hash: finalHash };
  }

  return outcome;
}

async function updateGroupLayoutInSettings(groupName, { icon, style, columns }, options = {}) {
  const confDir = getConfigDir(options.confDir);
  const settingsPath = path.join(confDir, "settings.yaml");
  try {
    await fs.access(settingsPath);
  } catch {
    return false;
  }

  await mutateYamlConfig(
    "settings.yaml",
    (doc) => {
      const rootMap = ensureRootMap(doc);
      let layoutPair = findMapPair(rootMap, "layout");
      let layoutMap;
      if (layoutPair && isMap(layoutPair.value)) {
        layoutMap = layoutPair.value;
      } else {
        layoutMap = new YAMLMap();
        if (layoutPair) {
          layoutPair.value = layoutMap;
        } else {
          rootMap.add(doc.createPair("layout", layoutMap));
        }
      }

      let groupPair = findMapPair(layoutMap, groupName);
      let groupMap;
      if (groupPair && isMap(groupPair.value)) {
        groupMap = groupPair.value;
      } else {
        groupMap = new YAMLMap();
        if (groupPair) {
          groupPair.value = groupMap;
        } else {
          layoutMap.add(doc.createPair(groupName, groupMap));
        }
      }

      if (icon !== undefined) setOrDeleteScalar(doc, groupMap, "icon", icon);
      if (style !== undefined) setOrDeleteScalar(doc, groupMap, "style", style);
      if (columns !== undefined) setOrDeleteScalar(doc, groupMap, "columns", columns);

      return { groupName };
    },
    options,
  );
  return true;
}

export async function updateGroupSettings(kind, payload, options = {}) {
  const oldName = validateRawGroupPath(null, payload?.oldName ?? payload?.name)[0];
  const requestedNewName = payload?.newName !== undefined ? validateName(payload.newName, "分组名称") : oldName;

  const hasLayoutUpdate =
    payload?.icon !== undefined || payload?.style !== undefined || payload?.columns !== undefined;

  let icon;
  if (payload?.icon !== undefined) {
    icon = validateOptionalText(payload.icon, "分组图标", 500);
  }

  let style;
  if (payload?.style !== undefined) {
    style = normalizeString(payload.style);
    if (!ALLOWED_LAYOUT_STYLES.has(style)) {
      throw new EditorError("分组排版方式仅支持 row 或 column", 400);
    }
  }

  let columns;
  if (payload?.columns !== undefined) {
    if (payload.columns === null || String(payload.columns).trim() === "") {
      columns = null;
    } else {
      const num = Number(payload.columns);
      if (!Number.isInteger(num) || num < 1 || num > 8) {
        throw new EditorError("分组列数必须为 1-8 之间的整数", 400);
      }
      columns = num;
    }
  }

  let outcome = { backupFile: null, hash: null, result: { oldName, newName: requestedNewName } };

  if (requestedNewName !== oldName) {
    outcome = await renameGroup(kind, { oldName, newName: requestedNewName }, { ...options, skipHash: true });
  }

  if (hasLayoutUpdate) {
    const layoutOutcome = await updateGroupLayoutInSettings(
      requestedNewName,
      { icon, style, columns },
      { ...options, skipHash: true },
    );
    if (!outcome.backupFile && layoutOutcome) {
      outcome.backupFile = "settings.yaml";
    }
  }

  const finalHash = options.skipHash ? null : computeConfigHash();
  return { ...outcome, hash: finalHash, result: { oldName, newName: requestedNewName, icon, style, columns } };
}

export async function renameGroup(kind, payload, options = {}) {
  const filename = kindToFilename(kind);
  const oldName = validateRawGroupPath(null, payload?.oldName)[0];
  const newName = validateName(payload?.newName, "新分组名称");

  if (oldName === newName) {
    throw new EditorError("新分组名称与原名称相同", 400);
  }

  const outcome = await mutateYamlConfig(
    filename,
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const match = findGroupPairInSeq(rootSeq, oldName);
      if (!match) {
        throw new EditorError(`未找到分组 "${oldName}"`, 404);
      }
      if (findGroupPairInSeq(rootSeq, newName)) {
        throw new EditorError(`分组 "${newName}" 已存在`, 409);
      }
      updatePairKeyName(doc, match.pair, newName);
      return { oldName, newName };
    },
    options,
  );

  await syncSettingsLayoutForGroupRename(oldName, newName, options);
  const finalHash = options.skipHash ? null : computeConfigHash();
  return { ...outcome, hash: finalHash };
}

export async function deleteGroup(kind, payload, options = {}) {
  const filename = kindToFilename(kind);
  const name = validateRawGroupPath(null, payload?.name)[0];

  return mutateYamlConfig(
    filename,
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const match = findGroupPairInSeq(rootSeq, name);
      if (!match) {
        throw new EditorError(`未找到分组 "${name}"`, 404);
      }
      rootSeq.items.splice(match.index, 1);
      return { deletedGroup: name };
    },
    options,
  );
}

export async function reorderGroups(kind, payload, options = {}) {
  const filename = kindToFilename(kind);
  const orderedNames = Array.isArray(payload?.orderedNames)
    ? payload.orderedNames.map((n) => String(n ?? "")).filter((n) => n.trim())
    : [];

  if (orderedNames.length === 0) {
    throw new EditorError("分组排序列表不能为空", 400);
  }

  const outcome = await mutateYamlConfig(
    filename,
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const byName = new Map();
      const nonGroupItems = [];

      for (const item of rootSeq.items) {
        if (isMap(item) && item.items.length > 0) {
          byName.set(getPairKeyString(item.items[0]), item);
        } else {
          nonGroupItems.push(item);
        }
      }

      const nextItems = [];
      for (const name of orderedNames) {
        if (byName.has(name)) {
          nextItems.push(byName.get(name));
          byName.delete(name);
        }
      }
      for (const remaining of byName.values()) {
        nextItems.push(remaining);
      }
      nextItems.push(...nonGroupItems);

      rootSeq.items = nextItems;
      return { orderedNames: nextItems.filter((n) => isMap(n) && n.items[0]).map((n) => getPairKeyString(n.items[0])) };
    },
    options,
  );

  await syncSettingsLayoutForGroupOrder(orderedNames, options);
  const finalHash = options.skipHash ? null : computeConfigHash();
  return { ...outcome, hash: finalHash };
}

// ============================================================
// Item Reorder & Cross-Group Move
// ============================================================

export async function reorderItems(kind, payload, options = {}) {
  const filename = kindToFilename(kind);
  const sourceGroupPath = validateRawGroupPath(payload?.sourceGroupPath, payload?.sourceGroup ?? payload?.group);
  const targetGroupPath = validateRawGroupPath(
    payload?.targetGroupPath,
    payload?.targetGroup ?? payload?.sourceGroup ?? payload?.group,
  );
  const fromIndex = Number.isInteger(payload?.fromIndex) ? payload.fromIndex : -1;
  const toIndex = Number.isInteger(payload?.toIndex) ? payload.toIndex : -1;
  const itemName = payload?.itemName !== undefined ? String(payload.itemName) : "";

  if (fromIndex < 0 && !itemName) {
    throw new EditorError("缺少有效的卡片排序定位参数", 400);
  }

  const expectedKind = filename === "services.yaml" ? "service" : "bookmark";

  return mutateYamlConfig(
    filename,
    (doc) => {
      const rootSeq = ensureRootSeq(doc);
      const source = findGroupByPath(rootSeq, sourceGroupPath);
      if (!source) {
        throw new EditorError(`未找到源分组 "${sourceGroupPath.join(" / ")}"`, 404);
      }

      const located = locateItemInGroupSeq(source.groupSeq, {
        itemIndex: fromIndex,
        originalName: itemName,
        expectedKind,
      });
      if (!located) {
        throw new EditorError("未找到待移动的卡片", 404);
      }

      const sameGroup =
        sourceGroupPath.length === targetGroupPath.length &&
        sourceGroupPath.every((seg, i) => seg === targetGroupPath[i]);

      const [movedNode] = source.groupSeq.items.splice(located.index, 1);

      if (sameGroup) {
        const clampedTo = Math.max(0, Math.min(toIndex < 0 ? source.groupSeq.items.length : toIndex, source.groupSeq.items.length));
        source.groupSeq.items.splice(clampedTo, 0, movedNode);
        return { sourceGroupPath, targetGroupPath, fromIndex: located.index, toIndex: clampedTo };
      }

      pruneEmptyGroupTrail(source.trail);
      const target = findGroupByPath(rootSeq, targetGroupPath, { createIfMissing: true, doc });
      const clampedTo = Math.max(0, Math.min(toIndex < 0 ? target.groupSeq.items.length : toIndex, target.groupSeq.items.length));
      target.groupSeq.items.splice(clampedTo, 0, movedNode);
      return { sourceGroupPath, targetGroupPath, fromIndex: located.index, toIndex: clampedTo };
    },
    options,
  );
}

// ============================================================
// Global & Appearance Settings (settings.yaml AST)
// ============================================================

export async function getEditableSettings(options = {}) {
  const confDir = getConfigDir(options.confDir);
  if (!options.confDir) {
    checkAndCopyConfig("settings.yaml");
  }
  const filePath = path.join(confDir, "settings.yaml");
  const rawContent = await fs.readFile(filePath, "utf8");
  const doc = parseDocument(rawContent);
  if (doc.errors && doc.errors.length > 0) {
    throw new EditorError(`settings.yaml 语法错误: ${doc.errors[0].message}`, 400);
  }

  const rootMap = isMap(doc.contents) ? doc.contents : null;
  const bgPair = findMapPair(rootMap, "background");
  let backgroundImage = "";
  let backgroundBlur = "";
  let backgroundOpacity = "";
  let backgroundBrightness = "";

  if (bgPair) {
    if (isMap(bgPair.value)) {
      backgroundImage = getMapScalarString(bgPair.value, "image");
      backgroundBlur = getMapScalarString(bgPair.value, "blur");
      backgroundOpacity = getMapScalarString(bgPair.value, "opacity");
      backgroundBrightness = getMapScalarString(bgPair.value, "brightness");
    } else if (isScalar(bgPair.value) && bgPair.value.value) {
      backgroundImage = String(bgPair.value.value);
    }
  }

  const quicklaunchPair = findMapPair(rootMap, "quicklaunch");
  const searchProvider =
    quicklaunchPair && isMap(quicklaunchPair.value) ? getMapScalarString(quicklaunchPair.value, "provider") : "";

  const customPair = findMapPair(rootMap, "custom");
  const customMap = customPair && isMap(customPair.value) ? customPair.value : null;
  const custom = {
    top_bar_style: getMapScalarString(customMap, "top_bar_style") || DEFAULT_CUSTOM_APPEARANCE.top_bar_style,
    card_theme: getMapScalarString(customMap, "card_theme") || DEFAULT_CUSTOM_APPEARANCE.card_theme,
    resource_style: getMapScalarString(customMap, "resource_style") || DEFAULT_CUSTOM_APPEARANCE.resource_style,
    header_opacity:
      getMapScalarString(customMap, "header_opacity") !== ""
        ? Number(getMapScalarString(customMap, "header_opacity"))
        : DEFAULT_CUSTOM_APPEARANCE.header_opacity,
    card_opacity:
      getMapScalarString(customMap, "card_opacity") !== ""
        ? Number(getMapScalarString(customMap, "card_opacity"))
        : DEFAULT_CUSTOM_APPEARANCE.card_opacity,
    bg_blur:
      getMapScalarString(customMap, "bg_blur") !== ""
        ? Number(getMapScalarString(customMap, "bg_blur"))
        : DEFAULT_CUSTOM_APPEARANCE.bg_blur,
    bg_overlay:
      getMapScalarString(customMap, "bg_overlay") !== ""
        ? Number(getMapScalarString(customMap, "bg_overlay"))
        : DEFAULT_CUSTOM_APPEARANCE.bg_overlay,
    datetime_gap:
      getMapScalarString(customMap, "datetime_gap") !== ""
        ? Number(getMapScalarString(customMap, "datetime_gap"))
        : DEFAULT_CUSTOM_APPEARANCE.datetime_gap,
    bubble_enabled: getMapBoolean(customMap, "bubble_enabled", DEFAULT_CUSTOM_APPEARANCE.bubble_enabled),
    bubble_count:
      getMapScalarString(customMap, "bubble_count") !== ""
        ? Number(getMapScalarString(customMap, "bubble_count"))
        : DEFAULT_CUSTOM_APPEARANCE.bubble_count,
    bubble_speed:
      getMapScalarString(customMap, "bubble_speed") !== ""
        ? Number(getMapScalarString(customMap, "bubble_speed"))
        : DEFAULT_CUSTOM_APPEARANCE.bubble_speed,
    bubble_size:
      getMapScalarString(customMap, "bubble_size") !== ""
        ? Number(getMapScalarString(customMap, "bubble_size"))
        : DEFAULT_CUSTOM_APPEARANCE.bubble_size,
    bubble_opacity:
      getMapScalarString(customMap, "bubble_opacity") !== ""
        ? Number(getMapScalarString(customMap, "bubble_opacity"))
        : DEFAULT_CUSTOM_APPEARANCE.bubble_opacity,
    bubble_palette: getMapScalarString(customMap, "bubble_palette") || DEFAULT_CUSTOM_APPEARANCE.bubble_palette,
  };

  return {
    title: getMapScalarString(rootMap, "title"),
    theme: getMapScalarString(rootMap, "theme"),
    color: getMapScalarString(rootMap, "color"),
    backgroundImage,
    backgroundBlur,
    backgroundOpacity,
    backgroundBrightness,
    cardBlur: getMapScalarString(rootMap, "cardBlur"),
    fiveColumns: getMapBoolean(rootMap, "fiveColumns", false),
    maxGroupColumns: getMapScalarString(rootMap, "maxGroupColumns"),
    fullWidth: getMapBoolean(rootMap, "fullWidth", false),
    hideVersion: getMapBoolean(rootMap, "hideVersion", false),
    target: getMapScalarString(rootMap, "target"),
    searchProvider,
    custom,
  };
}

function validateCustomAppearancePayload(input) {
  if (!input || typeof input !== "object") {
    throw new EditorError("主题外观参数格式无效", 400);
  }

  const topBarStyle = normalizeString(input.top_bar_style || DEFAULT_CUSTOM_APPEARANCE.top_bar_style);
  if (!ALLOWED_TOP_BAR_STYLES.has(topBarStyle)) {
    throw new EditorError("不支持的顶栏风格预设", 400);
  }

  const cardTheme = normalizeString(input.card_theme || DEFAULT_CUSTOM_APPEARANCE.card_theme);
  if (!ALLOWED_CARD_THEMES.has(cardTheme)) {
    throw new EditorError("不支持的卡片主题预设", 400);
  }

  const resourceStyle = normalizeString(input.resource_style || DEFAULT_CUSTOM_APPEARANCE.resource_style);
  if (!ALLOWED_RESOURCE_STYLES.has(resourceStyle)) {
    throw new EditorError("不支持的资源监控风格预设", 400);
  }

  const headerOpacity = Number(input.header_opacity ?? DEFAULT_CUSTOM_APPEARANCE.header_opacity);
  if (!Number.isFinite(headerOpacity) || headerOpacity < 0 || headerOpacity > 1) {
    throw new EditorError("顶栏透明度必须在 0 到 1 之间", 400);
  }

  const cardOpacity = Number(input.card_opacity ?? DEFAULT_CUSTOM_APPEARANCE.card_opacity);
  if (!Number.isFinite(cardOpacity) || cardOpacity < 0 || cardOpacity > 1) {
    throw new EditorError("卡片透明度必须在 0 到 1 之间", 400);
  }

  const bgBlur = Number(input.bg_blur ?? DEFAULT_CUSTOM_APPEARANCE.bg_blur);
  if (!Number.isFinite(bgBlur) || bgBlur < 0 || bgBlur > 32) {
    throw new EditorError("模糊度必须在 0 到 32px 之间", 400);
  }

  const bgOverlay = Number(input.bg_overlay ?? DEFAULT_CUSTOM_APPEARANCE.bg_overlay);
  if (!Number.isFinite(bgOverlay) || bgOverlay < 0 || bgOverlay > 0.8) {
    throw new EditorError("遮罩度必须在 0% 到 80% 之间", 400);
  }

  const datetimeGap = Number(input.datetime_gap ?? DEFAULT_CUSTOM_APPEARANCE.datetime_gap);
  if (!Number.isFinite(datetimeGap) || datetimeGap < 0 || datetimeGap > 300) {
    throw new EditorError("日期与搜索框间距必须在 0 到 300px 之间", 400);
  }

  const bubbleEnabled =
    input.bubble_enabled === undefined ? DEFAULT_CUSTOM_APPEARANCE.bubble_enabled : Boolean(input.bubble_enabled);

  const bubbleCount = Number(input.bubble_count ?? DEFAULT_CUSTOM_APPEARANCE.bubble_count);
  if (!Number.isFinite(bubbleCount) || bubbleCount < 0 || bubbleCount > 120) {
    throw new EditorError("动态泡泡数量必须在 0 到 120 之间", 400);
  }

  const bubbleSpeed = Number(input.bubble_speed ?? DEFAULT_CUSTOM_APPEARANCE.bubble_speed);
  if (!Number.isFinite(bubbleSpeed) || bubbleSpeed < 0.1 || bubbleSpeed > 2.0) {
    throw new EditorError("动态泡泡速度必须在 0.1 到 2.0 之间", 400);
  }

  const bubbleSize = Number(input.bubble_size ?? DEFAULT_CUSTOM_APPEARANCE.bubble_size);
  if (!Number.isFinite(bubbleSize) || bubbleSize < 15 || bubbleSize > 140) {
    throw new EditorError("动态泡泡尺寸必须在 15 到 140px 之间", 400);
  }

  const bubbleOpacity = Number(input.bubble_opacity ?? DEFAULT_CUSTOM_APPEARANCE.bubble_opacity);
  if (!Number.isFinite(bubbleOpacity) || bubbleOpacity < 0.1 || bubbleOpacity > 1) {
    throw new EditorError("动态泡泡透明度必须在 0.1 到 1 之间", 400);
  }

  const bubblePalette = normalizeString(input.bubble_palette || DEFAULT_CUSTOM_APPEARANCE.bubble_palette);
  if (!ALLOWED_BUBBLE_PALETTES.has(bubblePalette)) {
    throw new EditorError("不支持的动态泡泡配色方案", 400);
  }

  return {
    top_bar_style: topBarStyle,
    card_theme: cardTheme,
    resource_style: resourceStyle,
    header_opacity: Math.round(headerOpacity * 100) / 100,
    card_opacity: Math.round(cardOpacity * 100) / 100,
    bg_blur: Math.round(bgBlur),
    bg_overlay: Math.round(bgOverlay * 100) / 100,
    datetime_gap: Math.round(datetimeGap),
    bubble_enabled: bubbleEnabled,
    bubble_count: Math.round(bubbleCount),
    bubble_speed: Math.round(bubbleSpeed * 100) / 100,
    bubble_size: Math.round(bubbleSize),
    bubble_opacity: Math.round(bubbleOpacity * 100) / 100,
    bubble_palette: bubblePalette,
  };
}

export async function updateCustomAppearance(payload, options = {}) {
  const data = validateCustomAppearancePayload(payload);

  return mutateYamlConfig(
    "settings.yaml",
    (doc) => {
      const rootMap = ensureRootMap(doc);
      const existingCustomPair = findMapPair(rootMap, "custom");
      let customMap;
      if (existingCustomPair && isMap(existingCustomPair.value)) {
        customMap = existingCustomPair.value;
      } else {
        customMap = new YAMLMap();
        if (existingCustomPair) {
          existingCustomPair.value = customMap;
        } else {
          rootMap.add(doc.createPair("custom", customMap));
        }
      }

      setOrDeleteScalar(doc, customMap, "top_bar_style", data.top_bar_style);
      setOrDeleteScalar(doc, customMap, "card_theme", data.card_theme);
      setOrDeleteScalar(doc, customMap, "resource_style", data.resource_style);
      setOrDeleteScalar(doc, customMap, "header_opacity", data.header_opacity);
      setOrDeleteScalar(doc, customMap, "card_opacity", data.card_opacity);
      setOrDeleteScalar(doc, customMap, "bg_blur", data.bg_blur);
      setOrDeleteScalar(doc, customMap, "bg_overlay", data.bg_overlay);
      setOrDeleteScalar(doc, customMap, "datetime_gap", data.datetime_gap);
      setOrDeleteScalar(doc, customMap, "bubble_enabled", data.bubble_enabled);
      setOrDeleteScalar(doc, customMap, "bubble_count", data.bubble_count);
      setOrDeleteScalar(doc, customMap, "bubble_speed", data.bubble_speed);
      setOrDeleteScalar(doc, customMap, "bubble_size", data.bubble_size);
      setOrDeleteScalar(doc, customMap, "bubble_opacity", data.bubble_opacity);
      setOrDeleteScalar(doc, customMap, "bubble_palette", data.bubble_palette);
      setOrDeleteScalar(doc, customMap, "datetime_offset", null);

      return data;
    },
    options,
  );
}

function validateSettingsPayload(input) {
  if (!input || typeof input !== "object") {
    throw new EditorError("设置请求体格式无效", 400);
  }

  const title = validateOptionalText(input.title, "站点标题", 100);
  const theme = normalizeString(input.theme);
  if (!ALLOWED_THEMES.has(theme)) {
    throw new EditorError("主题模式仅支持自动/light/dark", 400);
  }

  const color = normalizeString(input.color);
  if (!ALLOWED_COLORS.has(color)) {
    throw new EditorError("不支持的配色方案", 400);
  }

  const backgroundImage = validateUrl(input.backgroundImage, {
    required: false,
    allowHash: false,
    allowRelative: true,
    label: "背景壁纸地址",
  });

  const backgroundBlur = normalizeString(input.backgroundBlur);
  if (!ALLOWED_BLURS.has(backgroundBlur)) {
    throw new EditorError("背景模糊度参数无效", 400);
  }

  let backgroundOpacity = null;
  if (input.backgroundOpacity !== undefined && input.backgroundOpacity !== null && String(input.backgroundOpacity).trim() !== "") {
    const num = Number(input.backgroundOpacity);
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      throw new EditorError("背景透明度必须为 0-100 之间的数字", 400);
    }
    backgroundOpacity = Math.round(num);
  }

  let backgroundBrightness = null;
  if (
    input.backgroundBrightness !== undefined &&
    input.backgroundBrightness !== null &&
    String(input.backgroundBrightness).trim() !== ""
  ) {
    const num = Number(input.backgroundBrightness);
    if (!Number.isFinite(num) || num < 0 || num > 200) {
      throw new EditorError("背景亮度必须为 0-200 之间的数字", 400);
    }
    backgroundBrightness = Math.round(num);
  }

  const cardBlur = normalizeString(input.cardBlur);
  if (!ALLOWED_BLURS.has(cardBlur)) {
    throw new EditorError("卡片模糊度参数无效", 400);
  }

  let maxGroupColumns = null;
  if (input.maxGroupColumns !== undefined && input.maxGroupColumns !== null && String(input.maxGroupColumns).trim() !== "") {
    const num = Number(input.maxGroupColumns);
    if (!Number.isInteger(num) || num < 3 || num > 8) {
      throw new EditorError("最大列数必须为 3-8 之间的整数", 400);
    }
    maxGroupColumns = num;
  }

  const target = validateTarget(input.target);
  const searchProvider = normalizeString(input.searchProvider);
  if (!ALLOWED_SEARCH_PROVIDERS.has(searchProvider)) {
    throw new EditorError("不支持的搜索引擎", 400);
  }

  return {
    title,
    theme,
    color,
    backgroundImage,
    backgroundBlur,
    backgroundOpacity,
    backgroundBrightness,
    cardBlur,
    fiveColumns: Boolean(input.fiveColumns),
    maxGroupColumns,
    fullWidth: Boolean(input.fullWidth),
    hideVersion: Boolean(input.hideVersion),
    target,
    searchProvider,
  };
}

export async function updateEditableSettings(payload, options = {}) {
  const data = validateSettingsPayload(payload);

  return mutateYamlConfig(
    "settings.yaml",
    (doc) => {
      const rootMap = ensureRootMap(doc);

      setOrDeleteScalar(doc, rootMap, "title", data.title);
      setOrDeleteScalar(doc, rootMap, "theme", data.theme);
      setOrDeleteScalar(doc, rootMap, "color", data.color);
      setOrDeleteScalar(doc, rootMap, "cardBlur", data.cardBlur);
      setOrDeleteScalar(doc, rootMap, "target", data.target);

      // Boolean settings: set true or remove if false (keeps YAML clean)
      setOrDeleteScalar(doc, rootMap, "fiveColumns", data.fiveColumns ? true : null);
      setOrDeleteScalar(doc, rootMap, "fullWidth", data.fullWidth ? true : null);
      setOrDeleteScalar(doc, rootMap, "hideVersion", data.hideVersion ? true : null);
      setOrDeleteScalar(doc, rootMap, "maxGroupColumns", data.maxGroupColumns);

      // Background object / scalar
      const hasAnyBg =
        Boolean(data.backgroundImage) ||
        Boolean(data.backgroundBlur) ||
        data.backgroundOpacity !== null ||
        data.backgroundBrightness !== null;

      const existingBgPair = findMapPair(rootMap, "background");
      if (!hasAnyBg) {
        setOrDeleteScalar(doc, rootMap, "background", null);
      } else {
        let bgMap;
        if (existingBgPair && isMap(existingBgPair.value)) {
          bgMap = existingBgPair.value;
        } else {
          bgMap = new YAMLMap();
          if (existingBgPair) {
            existingBgPair.value = bgMap;
          } else {
            rootMap.add(doc.createPair("background", bgMap));
          }
        }
        setOrDeleteScalar(doc, bgMap, "image", data.backgroundImage);
        setOrDeleteScalar(doc, bgMap, "blur", data.backgroundBlur);
        setOrDeleteScalar(doc, bgMap, "opacity", data.backgroundOpacity);
        setOrDeleteScalar(doc, bgMap, "brightness", data.backgroundBrightness);
      }

      // Quicklaunch search provider
      const existingQlPair = findMapPair(rootMap, "quicklaunch");
      if (data.searchProvider) {
        let qlMap;
        if (existingQlPair && isMap(existingQlPair.value)) {
          qlMap = existingQlPair.value;
        } else {
          qlMap = new YAMLMap();
          if (existingQlPair) {
            existingQlPair.value = qlMap;
          } else {
            rootMap.add(doc.createPair("quicklaunch", qlMap));
          }
        }
        setOrDeleteScalar(doc, qlMap, "provider", data.searchProvider);
      } else if (existingQlPair && isMap(existingQlPair.value)) {
        setOrDeleteScalar(doc, existingQlPair.value, "provider", null);
        if (existingQlPair.value.items.length === 0) {
          setOrDeleteScalar(doc, rootMap, "quicklaunch", null);
        }
      }

      return data;
    },
    options,
  );
}

// ============================================================
// Backup Snapshots & One-Click Rollback
// ============================================================

export async function listBackups(options = {}) {
  const confDir = getConfigDir(options.confDir);
  const backupsDir = path.join(confDir, "backups");
  let entries;
  try {
    entries = await fs.readdir(backupsDir);
  } catch (err) {
    if (err?.code === "ENOENT") return [];
    throw err;
  }

  const matched = entries
    .map((name) => {
      const m = name.match(BACKUP_FILE_RE);
      if (!m) return null;
      return {
        filename: name,
        targetFile: `${m[1]}.yaml`,
        timestamp: m[2],
        displayTime: formatDisplayTimestamp(m[2]),
      };
    })
    .filter(Boolean);

  const detailed = await Promise.all(
    matched.map(async (item) => {
      try {
        const stat = await fs.stat(path.join(backupsDir, item.filename));
        return {
          ...item,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
        };
      } catch {
        return null;
      }
    }),
  );

  return detailed
    .filter(Boolean)
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.filename.localeCompare(a.filename));
}

export async function restoreBackup(backupFilename, options = {}) {
  if (typeof backupFilename !== "string" || !BACKUP_FILE_RE.test(backupFilename)) {
    throw new EditorError("非法的备份文件名", 400);
  }
  const match = backupFilename.match(BACKUP_FILE_RE);
  const targetFile = `${match[1]}.yaml`;
  assertAllowedFilename(targetFile);

  const confDir = getConfigDir(options.confDir);
  const backupsDir = path.resolve(confDir, "backups");
  const backupPath = path.resolve(backupsDir, backupFilename);
  if (!backupPath.startsWith(backupsDir + path.sep)) {
    throw new EditorError("非法的备份文件路径", 400);
  }

  const targetPath = path.join(confDir, targetFile);
  const maxBackups = getMaxBackups(options.maxBackups);

  return withFileLock(targetPath, async () => {
    let backupContent;
    try {
      backupContent = await fs.readFile(backupPath, "utf8");
    } catch (err) {
      if (err?.code === "ENOENT") {
        throw new EditorError("指定的备份文件不存在", 404);
      }
      throw err;
    }

    // Validate snapshot integrity before overwriting active config
    validateSerializedYaml(targetFile, backupContent);

    // Create a safety backup of the current active file before rollback
    const safetyBackupFile = await createAndRotateBackup(confDir, targetFile, maxBackups);
    await writeFileSafely(targetPath, backupContent);

    if (!options.skipCacheInvalidation) {
      invalidateDashboardData();
    }

    const hash = options.skipHash ? null : computeConfigHash();
    return {
      restoredFrom: backupFilename,
      targetFile,
      safetyBackupFile,
      hash,
    };
  });
}
