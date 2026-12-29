import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MetaTag, ToolLoading, ToolPlaceholder, ToolSection } from '../core/shared';
import { CountText } from '../core/list';
import { FileCard } from '../core/file-card';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import {
  RESOURCE_FILE_LABELS,
  ResourceFileList,
  collectResourceFileEntries,
} from '../core/resource-files';
import {
  readNumber,
  readRecordArray,
  readString,
  readStringArray,
} from '../core/utils';
import { AnalysisNodeOverview } from './shared';

const { Text } = Typography;

/** get_analysis_node 的 files 键展示顺序。 */
const NODE_FILE_ORDER = ['script_file', 'command', 'params', 'output'] as const;

const RequestedFiles: FC<{ files: string[] }> = ({ files }) => {
  if (files.length === 0) return null;
  return (
    <Flex align="center" gap={6} wrap>
      <Text type="secondary" style={{ fontSize: 11 }}>
        Requested files
      </Text>
      {files.map((file) => (
        <MetaTag key={file} value={RESOURCE_FILE_LABELS[file] ?? file} />
      ))}
    </Flex>
  );
};

/**
 * `get_analysis_node` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示请求的文件列表，Output 展示节点概要 +
 * 系统登记的产物 `output_files` + 本次请求的文件正文，底部保留 Raw payload。
 */
export const GetAnalysisNodeView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedFiles = readStringArray(context.inputRecord, 'files');
  const out = context.outputRecord;
  const error = readOutputError(context);
  const outputFiles = readRecordArray(out, 'output_files');
  const total = readNumber(out, 'total');
  const message = (readString(out, 'message') ?? '').trim();
  const files = collectResourceFileEntries(out?.files, NODE_FILE_ORDER);

  const output = out ? (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <AnalysisNodeOverview out={out} title="Analysis node" />
      <ToolSection
        title="Output files"
        extra={<CountText count={total ?? outputFiles.length} unit="file" />}
      >
        <Flex vertical gap={8} style={{ minWidth: 0 }}>
          {message && !error && <Alert type="info" showIcon message={message} />}
          {outputFiles.length === 0 ? (
            <ToolPlaceholder text="No registered output files" />
          ) : (
            outputFiles.map((item, index) => (
              <FileCard
                key={readString(item, 'file_id') ?? index}
                item={item}
                index={index}
              />
            ))
          )}
        </Flex>
      </ToolSection>
      {files.length > 0 ? (
        <ResourceFileList files={files} title="Files" />
      ) : (
        requestedFiles.length > 0 && (
          <ToolSection title="Files">
            <ToolPlaceholder text="No file content in output" />
          </ToolSection>
        )
      )}
    </Flex>
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={requestedFiles.length > 0 ? <RequestedFiles files={requestedFiles} /> : undefined}
      output={output}
      outputLabel="Analysis node"
      executing={<ToolLoading text="Loading analysis node…" />}
      errorTitle="Get analysis node failed"
    />
  );
};
