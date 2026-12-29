/** 把未知值收窄成普通对象。 */
export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/**
 * 把「对象或 JSON 字符串」统一转成对象。
 *
 * 工具入参既可能是已解析的对象，也可能是后端直接透传的 JSON 字符串
 * （native 路径的 Arguments 就是模型的原始参数串）。
 */
export function asJsonRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string') return asRecord(value);
  try {
    return asRecord(JSON.parse(value));
  } catch {
    return null;
  }
}

/** 值转成可展示文本：字符串原样返回，其余 JSON 美化（无法序列化时回退 String）。 */
export function prettyValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** 读取字符串字段（数字 / 布尔会转成字符串，便于展示 ID 之类的字段）。 */
export function readString(record: Record<string, unknown> | null, key: string): string | undefined {
  const value = record?.[key];
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

/** 读取主键字段：空串与 "0" 均视为「无此关联」。 */
export function readID(record: Record<string, unknown> | null, key: string): string | undefined {
  const value = readString(record, key)?.trim();
  if (!value || value === '0') return undefined;
  return value;
}

/** 读取对象数组字段，过滤非对象项。 */
export function readRecordArray(
  record: Record<string, unknown> | null,
  key: string,
): Record<string, unknown>[] {
  const raw = record?.[key];
  if (!Array.isArray(raw)) return [];
  const out: Record<string, unknown>[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (obj) out.push(obj);
  }
  return out;
}

/** 读取字符串数组字段，过滤空串与非字符串项。 */
export function readStringArray(
  record: Record<string, unknown> | null,
  key: string,
): string[] {
  const raw = record?.[key];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    .map((item) => item.trim());
}

/**
 * 读取任意数组并转成可展示文本行（字符串原样，对象 JSON 美化）。
 *
 * 用于 `errors` / `warnings` / `input_validation_errors` 这类元素类型不固定的字符串列表。
 */
export function readDisplayStrings(
  record: Record<string, unknown> | null,
  key: string,
): string[] {
  const raw = record?.[key];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : prettyValue(item)))
    .filter((item) => item !== '');
}

/** 剥离界面引用 chip 的前缀（如 @script: / @workflow:），返回裸 ID。 */
export function stripRefPrefix(raw: string | undefined, prefix: string): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  if (value.toLowerCase().startsWith(prefix.toLowerCase())) {
    return value.slice(prefix.length).trim();
  }
  return value;
}

/** 读取数字字段（兼容后端把数字序列化成字符串的情况）。 */
export function readNumber(record: Record<string, unknown> | null, key: string): number | undefined {
  const value = record?.[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

/** 读取布尔字段。 */
export function readBoolean(record: Record<string, unknown> | null, key: string): boolean | undefined {
  const value = record?.[key];
  return typeof value === 'boolean' ? value : undefined;
}

/** 字节数格式化成可读大小（512 B / 1.2 KB / 3.4 MB）。 */
export function formatBytes(bytes?: number): string | undefined {
  if (bytes === undefined || !Number.isFinite(bytes)) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${Math.round(value * 10) / 10} ${units[index]}`;
}

/** 秒数格式化成紧凑时长（0.42s / 12.3s / 1m 05s）。 */
export function formatDurationSeconds(seconds?: number): string | undefined {
  if (seconds === undefined || !Number.isFinite(seconds)) return undefined;
  if (seconds < 1) return `${Math.round(seconds * 1000)}ms`;
  if (seconds < 60) return `${Math.round(seconds * 10) / 10}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}m ${rest.toString().padStart(2, '0')}s`;
}
