import type { FC } from 'react';
import { Flex, Tag, Typography } from 'antd';
import Markdown from '@/components/markdown';
import { CodePanel, MONOSPACE, ToolPlaceholder, ToolSection } from './shared';
import { asRecord, readBoolean, readString } from './utils';

const { Text } = Typography;

/** 资源文件类型 → 展示名（脚本 / 工作流 / 节点等的 files map key）。 */
export const RESOURCE_FILE_LABELS: Record<string, string> = {
  script_file: 'Script file',
  io_schema: 'IO schema',
  dag_definition: 'DAG definition',
  readme: 'README',
  params: 'Params',
  command: 'Command',
  output: 'Output',
};

const JSON_FILE_KEYS = new Set(['io_schema', 'dag_definition', 'params']);

export interface ResourceFileEntry {
  key: string;
  path: string;
  content: string;
  exists?: boolean;
}

/** 可解析的 JSON 文本（io_schema / dag_definition / params）格式化成缩进 JSON。 */
export function prettyJSONIfPossible(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return text;
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return text;
  }
}

/**
 * 把工具输出的 files map 转成有序数组。
 *
 * fallbacks 用于补充详情对象里自带的正文（如 ScriptDetail.readme_content、
 * WorkflowDetail.dag_definition / readme_content）：对应 key 未被 files 返回且正文非空时补入。
 */
export function collectResourceFileEntries(
  filesValue: unknown,
  order: readonly string[],
  fallbacks: ResourceFileEntry[] = [],
): ResourceFileEntry[] {
  const files = asRecord(filesValue);
  const entries: ResourceFileEntry[] = [];
  if (files) {
    for (const key of Object.keys(files)) {
      const record = asRecord(files[key]);
      if (!record) continue;
      entries.push({
        key,
        path: readString(record, 'path') ?? '',
        content: readString(record, 'content') ?? '',
        exists: readBoolean(record, 'exists'),
      });
    }
  }
  for (const fallback of fallbacks) {
    if (entries.some((entry) => entry.key === fallback.key)) continue;
    if (fallback.content.trim() === '') continue;
    entries.push({ ...fallback, exists: fallback.exists ?? true });
  }
  const rank = (key: string) => {
    const index = order.indexOf(key);
    return index === -1 ? order.length : index;
  };
  return entries.sort((a, b) => rank(a.key) - rank(b.key));
}

const ResourceFilePanel: FC<{ entry: ResourceFileEntry }> = ({ entry }) => {
  const label = RESOURCE_FILE_LABELS[entry.key] ?? entry.key;
  const exists = entry.exists !== false;
  const content = entry.content ?? '';
  const trimmed = content.trim();
  const isMarkdown = entry.key === 'readme';
  const displayText = JSON_FILE_KEYS.has(entry.key) ? prettyJSONIfPossible(content) : content;

  return (
    <Flex
      vertical
      gap={6}
      style={{ minWidth: 0, padding: 10, border: '1px solid #f0f0f0', borderRadius: 6 }}
    >
      <Flex align="center" justify="space-between" gap={8} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} style={{ minWidth: 0 }}>
          <Text strong style={{ fontSize: 12, flexShrink: 0 }}>
            {label}
          </Text>
          {entry.path && (
            // CSS 省略 + 原生 title：避免 antd ellipsis 测量在 React 19 下的无限循环（antd#53869）。
            <Text
              type="secondary"
              style={{
                fontSize: 11,
                fontFamily: MONOSPACE,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={entry.path}
            >
              {entry.path}
            </Text>
          )}
        </Flex>
        <Flex align="center" gap={6} style={{ flexShrink: 0 }}>
          {entry.exists === false && (
            <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>Missing</Tag>
          )}
          {exists && trimmed !== '' && (
            <Text
              type="secondary"
              copyable={{ text: content, tooltips: ['Copy content', 'Copied'] }}
              style={{ fontSize: 12 }}
            />
          )}
        </Flex>
      </Flex>
      {!exists ? (
        <ToolPlaceholder text="File does not exist" />
      ) : trimmed === '' ? (
        <ToolPlaceholder text="Empty file" />
      ) : isMarkdown ? (
        <div
          style={{
            maxHeight: '40vh',
            overflow: 'auto',
            padding: '4px 8px',
            borderRadius: 6,
            background: '#fafafa',
            border: '1px solid #f0f0f0',
          }}
        >
          <Markdown data={content} />
        </div>
      ) : (
        <CodePanel text={displayText} maxHeight="40vh" />
      )}
    </Flex>
  );
};

/** 入参里请求的 files（ResourceFile key 列表）标签行。 */
export const RequestedFilesTags: FC<{ files: string[] }> = ({ files }) => {
  if (files.length === 0) return null;
  return (
    <Flex align="center" gap={6} wrap>
      <Text type="secondary" style={{ fontSize: 11 }}>
        Requested files
      </Text>
      {files.map((file) => (
        <Tag key={file} style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
          {RESOURCE_FILE_LABELS[file] ?? file}
        </Tag>
      ))}
    </Flex>
  );
};

/** 资源文件区块：按文件类型展示路径、存在标记与正文（README 渲染 Markdown，JSON 自动美化）。 */
export const ResourceFileList: FC<{
  files: ResourceFileEntry[];
  title?: string;
  emptyText?: string;
}> = ({ files, title = 'Files', emptyText = 'No file contents in output' }) => (
  <ToolSection
    title={title}
    extra={
      files.length > 0 ? (
        <Text type="secondary" style={{ fontSize: 11 }}>
          {files.length} {files.length === 1 ? 'file' : 'files'}
        </Text>
      ) : undefined
    }
  >
    {files.length === 0 ? (
      <ToolPlaceholder text={emptyText} />
    ) : (
      <Flex vertical gap={10}>
        {files.map((entry) => (
          <ResourceFilePanel key={entry.key} entry={entry} />
        ))}
      </Flex>
    )}
  </ToolSection>
);
