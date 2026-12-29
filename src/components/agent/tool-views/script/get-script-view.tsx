import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import {
  RESOURCE_FILE_LABELS,
  ResourceFileList,
  collectResourceFileEntries,
} from '../core/resource-files';
import type { ResourceFileEntry } from '../core/resource-files';
import { readString } from '../core/utils';

const { Text } = Typography;

const KNOWN_FILES = ['script_file', 'io_schema', 'readme'] as const;

interface ScriptDetailView {
  scriptID?: string;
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

const ScriptOverview: FC<{ detail: ScriptDetailView }> = ({ detail }) => {
  const meta = detail.scriptID || detail.scriptName || detail.scriptType
    || detail.containerTemplateID || detail.description;
  const paths = [
    { label: 'Script file', value: detail.scriptFilePath },
    { label: 'IO schema', value: detail.ioSchemaPath },
    { label: 'README', value: detail.readmeFile },
    { label: 'Remote', value: detail.remoteURL },
  ].filter((item): item is { label: string; value: string } => !!item.value);

  if (!meta && paths.length === 0) return null;

  return (
    <ToolSection title="Script">
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        {meta && (
          <Flex vertical gap={6}>
            {detail.scriptName && (
              <Text strong style={{ fontSize: 14 }}>
                {detail.scriptName}
              </Text>
            )}
            <Flex align="center" gap={6} wrap>
              {detail.scriptID && (
                <MetaTag label="id" value={`#${detail.scriptID}`} mono title="Script ID" />
              )}
              {detail.scriptType && (
                <MetaTag label="type" value={detail.scriptType} color="blue" />
              )}
              {detail.containerTemplateID && (
                <MetaTag
                  label="container"
                  value={`#${detail.containerTemplateID}`}
                  mono
                  title="Container template ID"
                />
              )}
            </Flex>
            {detail.description && (
              <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {detail.description}
              </Text>
            )}
          </Flex>
        )}
        {paths.length > 0 && (
          <Flex vertical gap={4}>
            {paths.map((item) => (
              <PathRow key={item.label} label={item.label} value={item.value} />
            ))}
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

const ExecutingView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedID = normalizeScriptID(readString(context.inputRecord, 'script_id') ?? '');
  const requestedFiles = readRequestedFiles(context.inputRecord);

  return (
    <ToolSection title="Script">
      <Flex vertical gap={8}>
        <ToolLoading text={requestedID ? `Loading script #${requestedID}…` : 'Loading script…'} />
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
    </ToolSection>
  );
};

/**
 * `get_script` 的工具视图。
 *
 * 输出是 GetScriptOutput（内嵌 ScriptDetail + files map），因此按「脚本概要 + 文件正文」
 * 两段展示：概要汇总名称 / ID / 类型 / 容器模板 / 远程源与三个文件路径，文件区按
 * script_file → io_schema → readme 顺序展示正文（README 渲染 Markdown，io_schema 美化 JSON）。
 * 工具业务错误（例如脚本不存在）会以 `error` 字段出现在成功输出里，需与 is_error 一样处理。
 */
const GetScriptView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  if (context.executing) return <ExecutingView context={context} />;

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Script">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const detail = parseScriptDetail(context);
  const out = context.outputRecord;
  const errorText =
    (readString(out, 'error') ?? '').trim() ||
    (context.isError && !out ? outputText : '');

  return (
    <Flex vertical gap={16}>
      {errorText && (
        <Alert
          type="error"
          showIcon
          message="Get script failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}
      <ScriptOverview detail={detail} />
      {out ? (
        (!errorText || detail.files.length > 0) && <ResourceFileList files={detail.files} />
      ) : (
        !errorText && (
          <ToolSection title="Output">
            <CodePanel text={outputText} tone={context.isError ? 'danger' : 'default'} />
          </ToolSection>
        )
      )}
    </Flex>
  );
};

export default GetScriptView;
