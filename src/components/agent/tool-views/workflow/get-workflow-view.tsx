import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  MONOSPACE,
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
import {
  prettyValue,
  readID,
  readNumber,
  readRecordArray,
  readString,
  stripRefPrefix,
} from '../core/utils';

const { Text } = Typography;

const KNOWN_FILES = ['dag_definition', 'readme'] as const;

interface WorkflowDetailView {
  workflowID?: string;
  workflowKey?: string;
  name?: string;
  description?: string;
  category?: string;
  workflowDir?: string;
  dagDefinitionPath?: string;
  readmeFile?: string;
  remoteURL?: string;
  nodeCount?: number;
  edgeCount?: number;
  inputs?: unknown;
  scripts: Record<string, unknown>[];
  files: ResourceFileEntry[];
}

function readRequestedFiles(input: Record<string, unknown> | null): string[] {
  const raw = input?.files;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    .map((item) => item.trim());
}

function parseWorkflowDetail(context: ToolCallViewContext): WorkflowDetailView {
  const out = context.outputRecord;
  const inputID = stripRefPrefix(readString(context.inputRecord, 'workflow_id'), '@workflow:');
  const outputID = readID(out, 'workflow_id');
  const dagDefinition = readString(out, 'dag_definition') ?? '';
  const dagDefinitionPath = readString(out, 'dag_definition_path') ?? '';
  const readmeContent = readString(out, 'readme_content') ?? '';
  const readmeFile = readString(out, 'readme_file') ?? '';

  return {
    workflowID: outputID || inputID || undefined,
    workflowKey: readString(out, 'workflow_key') || undefined,
    name: readString(out, 'name'),
    description: readString(out, 'description'),
    category: readString(out, 'category'),
    workflowDir: readString(out, 'workflow_dir'),
    dagDefinitionPath: dagDefinitionPath || undefined,
    readmeFile: readmeFile || undefined,
    remoteURL: readString(out, 'remote_url'),
    nodeCount: readNumber(out, 'node_count'),
    edgeCount: readNumber(out, 'edge_count'),
    inputs: out?.inputs,
    scripts: readRecordArray(out, 'scripts'),
    files: collectResourceFileEntries(out?.files, KNOWN_FILES, [
      { key: 'dag_definition', path: dagDefinitionPath, content: dagDefinition, exists: true },
      { key: 'readme', path: readmeFile, content: readmeContent, exists: true },
    ]),
  };
}

const WorkflowOverview: FC<{ detail: WorkflowDetailView }> = ({ detail }) => {
  const hasContent = detail.workflowID || detail.name || detail.description || detail.category
    || detail.workflowKey || detail.nodeCount !== undefined || detail.edgeCount !== undefined;
  const paths = [
    { label: 'Directory', value: detail.workflowDir },
    { label: 'DAG file', value: detail.dagDefinitionPath },
    { label: 'README', value: detail.readmeFile },
    { label: 'Remote', value: detail.remoteURL },
  ].filter((item): item is { label: string; value: string } => !!item.value);

  if (!hasContent && paths.length === 0) return null;

  return (
    <ToolSection title="Workflow">
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        {hasContent && (
          <Flex vertical gap={6}>
            {detail.name && (
              <Text strong style={{ fontSize: 14 }}>
                {detail.name}
              </Text>
            )}
            <Flex align="center" gap={6} wrap>
              {detail.workflowID && (
                <MetaTag label="id" value={`#${detail.workflowID}`} mono title="Workflow ID" />
              )}
              {detail.category && <MetaTag label="category" value={detail.category} color="blue" />}
              {(detail.name || detail.workflowKey) && detail.nodeCount !== undefined && (
                <MetaTag label="nodes" value={detail.nodeCount} title="DAG node count" />
              )}
              {(detail.name || detail.workflowKey) && detail.edgeCount !== undefined && (
                <MetaTag label="edges" value={detail.edgeCount} title="DAG edge count" />
              )}
              {detail.workflowKey && (
                <MetaTag label="key" value={detail.workflowKey} mono title="Workflow directory key" />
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
              <PathRow key={item.label} label={item.label} value={item.value} labelWidth={76} />
            ))}
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

const WorkflowScripts: FC<{ scripts: Record<string, unknown>[] }> = ({ scripts }) => {
  if (scripts.length === 0) return null;
  return (
    <ToolSection
      title="Scripts"
      extra={
        <Text type="secondary" style={{ fontSize: 11 }}>
          {scripts.length} {scripts.length === 1 ? 'script' : 'scripts'}
        </Text>
      }
    >
      <Flex vertical gap={6}>
        {scripts.map((script, index) => {
          const id = readID(script, 'script_id');
          const name = readString(script, 'script_name') || (id ? `Script #${id}` : `Script ${index + 1}`);
          const key = readString(script, 'script_key');
          return (
            <Flex
              key={id ?? key ?? index}
              align="center"
              gap={6}
              wrap
              style={{ padding: '6px 8px', border: '1px solid #f0f0f0', borderRadius: 6, minWidth: 0 }}
            >
              <Text style={{ fontSize: 12 }}>{name}</Text>
              {id && <MetaTag label="id" value={`#${id}`} mono title="Script ID" />}
              {key && (
                <Text
                  type="secondary"
                  style={{ fontSize: 11, fontFamily: MONOSPACE }}
                  copyable={{ text: key, tooltips: ['Copy', 'Copied'] }}
                >
                  {key}
                </Text>
              )}
            </Flex>
          );
        })}
      </Flex>
    </ToolSection>
  );
};

const WorkflowInputs: FC<{ inputs?: unknown }> = ({ inputs }) => {
  if (!Array.isArray(inputs) || inputs.length === 0) return null;
  return (
    <ToolSection
      title="Inputs"
      extra={
        <Text type="secondary" style={{ fontSize: 11 }}>
          {inputs.length} {inputs.length === 1 ? 'field' : 'fields'}
        </Text>
      }
    >
      <CodePanel text={prettyValue(inputs)} maxHeight="30vh" />
    </ToolSection>
  );
};

const ExecutingView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedID = stripRefPrefix(readString(context.inputRecord, 'workflow_id'), '@workflow:');
  const requestedFiles = readRequestedFiles(context.inputRecord);

  return (
    <ToolSection title="Workflow">
      <Flex vertical gap={8}>
        <ToolLoading
          text={requestedID ? `Loading workflow #${requestedID}…` : 'Loading workflow…'}
        />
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
 * `get_workflow` 的工具视图。
 *
 * 输出是 GetWorkflowOutput（内嵌 WorkflowDetail + files map）：按「工作流概要 + 引用脚本 +
 * 工作流级 inputs + 文件正文」展示。DAG 定义 / README 走统一的资源文件面板（JSON 美化、
 * README 渲染 Markdown），概要里保留目录 / 文件路径与 remote_url。
 */
const GetWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  if (context.executing) return <ExecutingView context={context} />;

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Workflow">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const out = context.outputRecord;
  const detail = parseWorkflowDetail(context);
  const errorText =
    (readString(out, 'error') ?? '').trim() ||
    (context.isError && !out ? outputText : '');

  return (
    <Flex vertical gap={16}>
      {errorText && (
        <Alert
          type="error"
          showIcon
          message="Get workflow failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}
      <WorkflowOverview detail={detail} />
      {out ? (
        <>
          <WorkflowScripts scripts={detail.scripts} />
          <WorkflowInputs inputs={detail.inputs} />
          {(!errorText || detail.files.length > 0) && (
            <ResourceFileList files={detail.files} />
          )}
        </>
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

export default GetWorkflowView;
