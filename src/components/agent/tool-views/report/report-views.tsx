import type { FC, ReactNode } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  MarkdownPanel,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { createDeclarativeToolView } from '../core/fields';
import { FileEditInput } from '../core/result';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import { readID, readString, stripRefPrefix } from '../core/utils';

const { Text } = Typography;
const REPORT_PREFIX = '@report:';

/** 项目报告头信息（report_id / project_id / title / file_path）。 */
export const ReportOverview: FC<{
  out: Record<string, unknown> | null;
  title?: string;
  extra?: ReactNode;
}> = ({ out, title = 'Report', extra }) => {
  if (!out) return null;
  const reportID = readID(out, 'report_id');
  const projectID = readID(out, 'project_id');
  const reportTitle = readString(out, 'title');
  const filePath = readString(out, 'file_path');
  if (!reportID && !reportTitle && !filePath) return null;

  return (
    <ToolSection title={title} extra={extra}>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        {reportTitle && (
          <Text strong style={{ fontSize: 14 }}>
            {reportTitle}
          </Text>
        )}
        <Flex align="center" gap={6} wrap>
          {reportID && <MetaTag label="id" value={`#${reportID}`} mono title="Report ID" />}
          {projectID && <MetaTag label="project" value={`#${projectID}`} mono />}
        </Flex>
        {filePath && <PathRow label="File" value={filePath} labelWidth={52} />}
      </Flex>
    </ToolSection>
  );
};

/** 报告正文区块（Markdown 渲染，可复制全文）。 */
const ReportContent: FC<{ content: string; title?: string }> = ({
  content,
  title = 'Content',
}) => {
  if (content.trim() === '') {
    return (
      <ToolSection title={title}>
        <ToolPlaceholder text="No content" />
      </ToolSection>
    );
  }
  return (
    <ToolSection
      title={title}
      extra={
        <Text
          type="secondary"
          copyable={{ text: content, tooltips: ['Copy content', 'Copied'] }}
          style={{ fontSize: 12 }}
        />
      }
    >
      <MarkdownPanel text={content} maxHeight="50vh" />
    </ToolSection>
  );
};

/** `get_report`：按 report_id 查看项目报告标题、正文文件路径与正文（Markdown）。 */
export const GetReportView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const reportID = stripRefPrefix(readString(context.inputRecord, 'report_id'), REPORT_PREFIX);
  const out = context.outputRecord;
  const error = readOutputError(context);
  const content = readString(out, 'content') ?? '';

  const output = out && !error ? (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <ReportOverview out={out} title="Report" />
      <ReportContent content={content} />
    </Flex>
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={
        reportID ? <MetaTag label="report" value={`#${reportID}`} mono title="Report ID" /> : undefined
      }
      output={output}
      outputLabel="Report"
      executing={
        <ToolLoading text={reportID ? `Loading report #${reportID}…` : 'Loading report…'} />
      }
      errorTitle="Get report failed"
    />
  );
};

/** `create_report`：新建项目报告并写入正文（Markdown）。 */
export const CreateReportView = createDeclarativeToolView({
  executingText: 'Creating report…',
  inputFields: [
    { key: 'title', label: 'title' },
    { key: 'content', label: 'content', kind: 'markdown', maxHeight: '40vh' },
  ],
  outputFields: [
    { key: 'report_id', label: 'report', kind: 'id', prefix: '#' },
    { key: 'project_id', label: 'project', kind: 'id', prefix: '#' },
    { key: 'title', label: 'title' },
    { key: 'file_path', label: 'file', kind: 'path' },
  ],
  errorMessage: 'Create report failed',
});

/** `update_report`：文本替换（old_string → new_string）或字段覆盖（title / content）。 */
export const UpdateReportView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const reportID = stripRefPrefix(readString(input, 'report_id'), REPORT_PREFIX);
  const title = (readString(input, 'title') ?? '').trim();
  const content = readString(input, 'content') ?? '';
  const oldString = readString(input, 'old_string');
  const newString = readString(input, 'new_string');
  const hasReplace = (oldString ?? '') !== '' || (newString ?? '') !== '';
  const hasInput = !!(reportID || title || content.trim() !== '' || hasReplace);

  const inputSection = hasInput ? (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      {(reportID || title) && (
        <ToolSection title="Target">
          <Flex align="center" gap={6} wrap>
            {reportID && (
              <MetaTag label="report" value={`#${reportID}`} mono title="Report ID" />
            )}
            {title && <MetaTag label="title" value={title} />}
          </Flex>
        </ToolSection>
      )}
      {content.trim() !== '' && (
        <ToolSection title="Content">
          <MarkdownPanel text={content} maxHeight="40vh" />
        </ToolSection>
      )}
      {hasReplace && (
        <FileEditInput file="output.md" oldString={oldString} newString={newString} />
      )}
    </Flex>
  ) : undefined;

  const out = context.outputRecord;
  const error = readOutputError(context);
  const output = out && !error ? <ReportOverview out={out} title="Updated report" /> : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={context.inputRecord ? inputSection : undefined}
      output={output}
      outputLabel="Report"
      executing={
        <ToolLoading text={reportID ? `Updating report #${reportID}…` : 'Updating report…'} />
      }
      errorTitle="Update report failed"
    />
  );
};
