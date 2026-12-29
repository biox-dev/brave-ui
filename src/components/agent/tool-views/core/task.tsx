import type { FC } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import { CodePanel, MetaTag, PathRow, ToolSection } from './shared';
import { NodeStatusCounts, StatusTag } from './status';
import { readBoolean, readID, readNumber, readRecordArray, readString } from './utils';

const { Text } = Typography;

/**
 * 异步任务 / 分析运行的状态快照（`get_task` / `wait_task` 的 `AnalysisTaskStatus`）。
 *
 * 把状态、容器实例、节点分布、磁盘路径与日志集中成同一套展示，避免每个任务类工具
 * 各写一份字段拼装。`extra` 用于追加工具特有的头部标签（如 `submitted` / `timed_out`）。
 */
export const TaskStatusBlock: FC<{
  out: Record<string, unknown> | null;
  title?: string;
  extra?: React.ReactNode;
}> = ({ out, title = 'Task', extra }) => {
  if (!out) return null;

  const taskType = readString(out, 'task_type');
  const taskID = readID(out, 'task_id');
  const name = readString(out, 'name');
  const status = readString(out, 'status');
  const terminal = readBoolean(out, 'terminal');
  const success = readBoolean(out, 'success');
  const exitCode = readNumber(out, 'exit_code');
  const errorMessage = (readString(out, 'error_message') ?? '').trim();
  const scriptID = readID(out, 'script_id');
  const analysisRunID = readID(out, 'analysis_run_id');
  const analysisKey = readString(out, 'analysis_key');
  const scheduler = readString(out, 'scheduler');
  const nodeCount = readNumber(out, 'node_count');
  const containerID = readID(out, 'container_instance_id');
  const containerStatus = readString(out, 'container_status');
  const containers = readRecordArray(out, 'containers');
  const workspaceDir = readString(out, 'workspace_dir');
  const outputDir = readString(out, 'output_dir');
  const paramsPath = readString(out, 'params_path');
  const logPath = readString(out, 'log_path');
  const log = readString(out, 'log') ?? '';

  return (
    <ToolSection
      title={title}
      extra={
        <>
          {status && <StatusTag status={status} />}
          {terminal === true && (
            <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>Terminal</Tag>
          )}
          {success === true && (
            <Tag color="success" style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
              Success
            </Tag>
          )}
          {extra}
        </>
      }
    >
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        {name && (
          <Text strong style={{ fontSize: 13 }}>
            {name}
          </Text>
        )}
        <Flex align="center" gap={6} wrap>
          {taskType && <MetaTag label="type" value={taskType} color="blue" />}
          {taskID && <MetaTag label="task" value={`#${taskID}`} mono />}
          {exitCode !== undefined && <MetaTag label="exit" value={exitCode} mono title="Exit code" />}
          {scriptID && <MetaTag label="script" value={`#${scriptID}`} mono />}
          {analysisRunID && <MetaTag label="analysis" value={`#${analysisRunID}`} mono />}
          {analysisKey && <MetaTag label="key" value={analysisKey} mono />}
          {scheduler && <MetaTag label="scheduler" value={scheduler} />}
          {nodeCount !== undefined && <MetaTag label="nodes" value={nodeCount} />}
          {containerID && <MetaTag label="container" value={`#${containerID}`} mono />}
          {containerStatus && <MetaTag label="container" value={containerStatus} />}
        </Flex>
        <NodeStatusCounts counts={out.node_status_counts} />
        {errorMessage && <Alert type="error" showIcon message={errorMessage} />}
        {containers.length > 0 && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {containers.map((container, index) => {
              const nodeID = readID(container, 'analysis_node_id');
              const nodeName = readString(container, 'node_name');
              const id = readID(container, 'container_instance_id');
              const cstatus = readString(container, 'container_status');
              const runtimeID = readString(container, 'runtime_id');
              return (
                <Flex key={index} align="center" gap={6} wrap>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {nodeName || (nodeID ? `node #${nodeID}` : `container ${index + 1}`)}
                  </Text>
                  {id && <MetaTag label="instance" value={`#${id}`} mono />}
                  {cstatus && <MetaTag label="status" value={cstatus} />}
                  {runtimeID && <MetaTag label="runtime" value={runtimeID} mono />}
                </Flex>
              );
            })}
          </Flex>
        )}
        {(workspaceDir || outputDir || paramsPath || logPath) && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {workspaceDir && <PathRow label="Workspace" value={workspaceDir} labelWidth={76} />}
            {outputDir && <PathRow label="Output dir" value={outputDir} labelWidth={76} />}
            {paramsPath && <PathRow label="Params" value={paramsPath} labelWidth={76} />}
            {logPath && <PathRow label="Log path" value={logPath} labelWidth={76} />}
          </Flex>
        )}
        {log.trim() !== '' ? (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Log
            </Text>
            <CodePanel text={log} tone="terminal" maxHeight="50vh" />
          </Flex>
        ) : null}
      </Flex>
    </ToolSection>
  );
};
