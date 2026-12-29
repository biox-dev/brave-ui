import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MetaTag, ToolLoading } from '../core/shared';
import {
  RESOURCE_FILE_LABELS,
  ResourceFileList,
  collectResourceFileEntries,
} from '../core/resource-files';
import type { ResourceFileEntry } from '../core/resource-files';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import { readString } from '../core/utils';
import { ScriptOverview } from './shared';

const { Text } = Typography;

const KNOWN_FILES = ['script_file', 'io_schema', 'readme'] as const;

interface ScriptDetailView {
  scriptID?: string;
  scriptKey?: string;
  scriptName?: string;
  description?: string;
  scriptType?: string;
  containerTemplateID?: string;
  scriptFilePath?: string;
  ioSchemaPath?: string;
  readmeFile?: string;
  remoteURL?: string;
  files: ResourceFileEntry[];
}

/** 剥离用户消息里 @script:<id> 引用前缀，得到裸脚本 ID。 */
function normalizeScriptID(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^@script:/i, '').trim();
}

/** 读取入参里请求的 files（未请求时返回空数组，表示全部文件）。 */
function readRequestedFiles(input: Record<string, unknown> | null): string[] {
  const raw = input?.files;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    .map((item) => item.trim());
}

function parseScriptDetail(context: ToolCallViewContext): ScriptDetailView {
  const out = context.outputRecord;
  const inputID = normalizeScriptID(readString(context.inputRecord, 'script_id') ?? '');
  const outputID = readString(out, 'script_id') ?? '';
  const readmeContent = readString(out, 'readme_content') ?? '';
  const readmeFile = readString(out, 'readme_file') ?? '';

  return {
    scriptID: outputID || inputID || undefined,
    scriptKey: readString(out, 'script_key') || undefined,
    scriptName: readString(out, 'script_name'),
    description: readString(out, 'description'),
    scriptType: readString(out, 'script_type'),
    containerTemplateID: readString(out, 'container_template_id'),
    scriptFilePath: readString(out, 'script_file_path'),
    ioSchemaPath: readString(out, 'io_schema_path'),
    readmeFile: readmeFile || undefined,
    remoteURL: readString(out, 'remote_url'),
    // 调用方可能只请求了部分文件，但 readme_content 始终随 ScriptDetail 回传；
    // 缺失 readme 文件时由 fallback 补成 readme 展示，避免漏掉脚本说明。
    files: collectResourceFileEntries(out?.files, KNOWN_FILES, [
      { key: 'readme', path: readmeFile, content: readmeContent, exists: true },
    ]),
  };
}

/** get_script 入参：目标脚本 ID 与请求的文件列表。 */
const GetScriptInput: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const scriptID = normalizeScriptID(readString(context.inputRecord, 'script_id') ?? '');
  const requestedFiles = readRequestedFiles(context.inputRecord);
  if (!scriptID && requestedFiles.length === 0) return null;

  return (
    <Flex vertical gap={8} style={{ minWidth: 0 }}>
      {scriptID && <MetaTag label="script" value={`#${scriptID}`} mono title="Script ID" />}
      {requestedFiles.length > 0 && (
        <Flex align="center" gap={6} wrap>
          <Text type="secondary" style={{ fontSize: 11 }}>
            Requested files
          </Text>
          {requestedFiles.map((file) => (
            <MetaTag key={file} value={RESOURCE_FILE_LABELS[file] ?? file} />
          ))}
        </Flex>
      )}
    </Flex>
  );
};

/**
 * `get_script` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示请求的脚本 ID / 文件，Output 展示脚本概要 +
 * 文件正文（script_file → io_schema → readme，README 渲染 Markdown，JSON 自动美化），
 * 底部保留 Raw payload。
 */
const GetScriptView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedID = normalizeScriptID(readString(context.inputRecord, 'script_id') ?? '');
  const out = context.outputRecord;
  const error = readOutputError(context);
  const detail = parseScriptDetail(context);

  const output = out ? (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <ScriptOverview summary={detail} title="Script" />
      {(!error || detail.files.length > 0) && <ResourceFileList files={detail.files} />}
    </Flex>
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={context.inputRecord ? <GetScriptInput context={context} /> : undefined}
      output={output}
      outputLabel="Script"
      executing={
        <ToolLoading text={requestedID ? `Loading script #${requestedID}…` : 'Loading script…'} />
      }
      errorTitle="Get script failed"
    />
  );
};

export default GetScriptView;
