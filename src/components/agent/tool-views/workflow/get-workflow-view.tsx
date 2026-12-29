import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { CodePanel, MetaTag, MONOSPACE, ToolLoading, ToolSection } from '../core/shared';
import {
  RESOURCE_FILE_LABELS,
  ResourceFileList,
  collectResourceFileEntries,
} from '../core/resource-files';
import type { ResourceFileEntry } from '../core/resource-files';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import {
  prettyValue,
  readID,
  readNumber,
  readRecordArray,
  readString,
  stripRefPrefix,
} from '../core/utils';
import { WorkflowOverview } from './shared';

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

/** get_workflow 入参：目标工作流 ID 与请求的文件列表。 */
const GetWorkflowInput: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedID = stripRefPrefix(readString(context.inputRecord, 'workflow_id'), '@workflow:');
  const requestedFiles = readRequestedFiles(context.inputRecord);
  if (!requestedID && requestedFiles.length === 0) return null;

  return (
    <Flex vertical gap={8} style={{ minWidth: 0 }}>
      {requestedID && (
        <MetaTag label="workflow" value={`#${requestedID}`} mono title="Workflow ID" />
      )}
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
 * `get_workflow` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示请求的工作流 ID / 文件，Output 展示工作流概要 +
 * 引用脚本 + 工作流级 inputs + 文件正文（DAG 定义 / README 走统一的资源文件面板），
 * 底部保留 Raw payload。
 */
const GetWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedID = stripRefPrefix(readString(context.inputRecord, 'workflow_id'), '@workflow:');
  const out = context.outputRecord;
  const error = readOutputError(context);
  const detail = parseWorkflowDetail(context);

  const output = out ? (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <WorkflowOverview summary={detail} />
      <WorkflowScripts scripts={detail.scripts} />
      <WorkflowInputs inputs={detail.inputs} />
      {(!error || detail.files.length > 0) && <ResourceFileList files={detail.files} />}
    </Flex>
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={context.inputRecord ? <GetWorkflowInput context={context} /> : undefined}
      output={output}
      outputLabel="Workflow"
      executing={
        <ToolLoading
          text={requestedID ? `Loading workflow #${requestedID}…` : 'Loading workflow…'}
        />
      }
      errorTitle="Get workflow failed"
    />
  );
};

export default GetWorkflowView;
