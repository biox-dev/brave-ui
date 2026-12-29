import type { FC, ReactNode } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MarkdownPanel,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { createDeclarativeToolView } from '../core/fields';
import { FileEditInput } from '../core/result';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import { prettyValue, readID, readString, stripRefPrefix } from '../core/utils';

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

  if (context.executing) {
    return (
      <ToolSection title="Report">
        <Flex vertical gap={8}>
          <ToolLoading
            text={reportID ? `Loading report #${reportID}…` : 'Loading report…'}
          />
          {reportID && (
            <MetaTag label="report" value={`#${reportID}`} mono title="Report ID" />
          )}
        </Flex>
      </ToolSection>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Report">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const out = context.outputRecord;
  const error = readOutputError(context);
  const content = readString(out, 'content') ?? '';

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Get report failed" message={error} />}
      <ReportOverview out={out} title="Report" />
      {out && !error && <ReportContent content={content} />}
      {!out && !error && (
        <ToolSection title="Output">
          <CodePanel
            text={outputText}
            tone={context.isError ? 'danger' : 'default'}
            maxHeight="40vh"
          />
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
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
        <ToolSection title="Input · Target">
          <Flex align="center" gap={6} wrap>
            {reportID && (
              <MetaTag label="report" value={`#${reportID}`} mono title="Report ID" />
            )}
            {title && <MetaTag label="title" value={title} />}
          </Flex>
        </ToolSection>
      )}
      {content.trim() !== '' && (
        <ToolSection title="Input · Content">
          <MarkdownPanel text={content} maxHeight="40vh" />
        </ToolSection>
      )}
      {hasReplace && (
        <FileEditInput file="output.md" oldString={oldString} newString={newString} />
      )}
    </Flex>
  ) : null;

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Report">
          <ToolLoading
            text={reportID ? `Updating report #${reportID}…` : 'Updating report…'}
          />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {inputSection}
      {error && <ToolErrorAlert title="Update report failed" message={error} />}
      {out && !error && <ReportOverview out={out} title="Updated report" />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Report'}>
          {outputText ? (
            <CodePanel
              text={outputText}
              tone={context.isError ? 'danger' : 'default'}
              maxHeight="40vh"
            />
          ) : (
            <ToolPlaceholder text="No output" />
          )}
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};
