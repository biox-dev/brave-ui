import type { FC } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  Metric,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { FieldSet, createDeclarativeToolView } from '../core/fields';
import { createListToolView } from '../core/list';
import { FileCard } from '../core/file-card';
import { ChangedSection } from '../core/result';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import {
  prettyValue,
  readBoolean,
  readID,
  readNumber,
  readString,
  readStringArray,
  stripRefPrefix,
} from '../core/utils';

const { Text } = Typography;

/** `list_file`：项目 / 数据集文件列表，每个文件一张摘要卡片。 */
export const ListFileView = createListToolView({
  title: 'Files',
  executingText: 'Loading files…',
  emptyText: 'No matching files',
  itemsKey: 'files',
  errorTitle: 'List files failed',
  itemKey: (item) => readID(item, 'file_id'),
  filters: (input) => {
    const datasetID = stripRefPrefix(readString(input, 'dataset_id'), '@dataset:');
    const roles = readStringArray(input, 'roles');
    const limit = readNumber(input, 'limit');
    return [
      { label: 'dataset', value: datasetID ? `#${datasetID}` : undefined },
      { label: 'roles', value: roles.length > 0 ? roles.join(', ') : undefined },
      { label: 'limit', value: limit !== undefined && limit > 0 ? String(limit) : undefined },
    ];
  },
  renderItem: (item, index) => <FileCard item={item} index={index} />,
});

const GET_FILE_INPUT_FIELDS = [
  { key: 'file_id', label: 'file', kind: 'id' as const, prefix: '#' },
  { key: 'offset', label: 'offset', kind: 'number' as const },
  { key: 'limit', label: 'limit', kind: 'number' as const },
];

/** `get_file`：文件元信息 + 分批读取窗口 + 正文。 */
export const GetFileView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const inputSection = (
    <ToolSection title="Input">
      <FieldSet record={context.inputRecord} fields={GET_FILE_INPUT_FIELDS} />
    </ToolSection>
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="File">
          <ToolLoading text="Reading file…" />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        {inputSection}
        <ToolSection title="File">
          <ToolPlaceholder text="No output" />
        </ToolSection>
      </Flex>
    );
  }

  const out = context.outputRecord;
  const error = readOutputError(context);
  const fileID = readID(out, 'file_id');
  const fileName = readString(out, 'file_name');
  const filePath = readString(out, 'file_path');
  const format = readString(out, 'format');
  const datasetID = readID(out, 'dataset_id');
  const offset = readNumber(out, 'offset');
  const lineCount = readNumber(out, 'line_count');
  const nextOffset = readNumber(out, 'next_offset');
  const hasMore = readBoolean(out, 'has_more') === true;
  const truncated = readBoolean(out, 'truncated') === true;
  const message = (readString(out, 'message') ?? '').trim();
  const content = readString(out, 'content') ?? '';

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Get file failed" message={error} />}
      {inputSection}
      {out ? (
        <ToolSection
          title="File"
          extra={
            <>
              {fileID && <MetaTag label="id" value={`#${fileID}`} mono title="File ID" />}
              {format && <MetaTag value={format} color="blue" />}
              {datasetID && <MetaTag label="dataset" value={`#${datasetID}`} mono />}
            </>
          }
        >
          <Flex vertical gap={8} style={{ minWidth: 0 }}>
            {fileName && (
              <Text strong style={{ fontSize: 14 }}>
                {fileName}
              </Text>
            )}
            {filePath && <PathRow label="Path" value={filePath} labelWidth={52} />}
            {(offset !== undefined ||
              lineCount !== undefined ||
              nextOffset !== undefined ||
              hasMore ||
              truncated) && (
              <Flex align="center" gap={12} wrap>
                {offset !== undefined && <Metric label="offset" value={offset} mono />}
                {lineCount !== undefined && <Metric label="lines" value={lineCount} mono />}
                {nextOffset !== undefined && nextOffset > 0 && (
                  <Metric label="next" value={nextOffset} mono />
                )}
                {hasMore && (
                  <Tag
                    color="warning"
                    style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
                  >
                    Has more
                  </Tag>
                )}
                {truncated && (
                  <Tag
                    color="warning"
                    style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
                  >
                    Truncated
                  </Tag>
                )}
              </Flex>
            )}
            {message && <Alert type="info" showIcon message={message} />}
            {content.trim() !== '' ? (
              <CodePanel text={content} maxHeight="50vh" />
            ) : (
              <ToolPlaceholder text="No readable text content" />
            )}
          </Flex>
        </ToolSection>
      ) : (
        !error && (
          <ToolSection title="Output">
            <CodePanel
              text={outputText}
              tone={context.isError ? 'danger' : 'default'}
              maxHeight="40vh"
            />
          </ToolSection>
        )
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** `update_file`：元数据更新入参 + 更新后的字段 + changed。 */
export const UpdateFileView = createDeclarativeToolView({
  executingText: 'Updating file…',
  inputFields: [
    { key: 'file_id', label: 'file', kind: 'id', prefix: '#' },
    { key: 'file_name', label: 'file_name' },
    { key: 'path', label: 'path', kind: 'path' },
    { key: 'format', label: 'format' },
    { key: 'file_key', label: 'file_key' },
    { key: 'role', label: 'role' },
    { key: 'prefix', label: 'prefix' },
    { key: 'storage', label: 'storage' },
    { key: 'description', label: 'description' },
  ],
  outputFields: [
    { key: 'file_id', label: 'file', kind: 'id', prefix: '#' },
    { key: 'file_name', label: 'file_name' },
    { key: 'path', label: 'path', kind: 'path' },
    { key: 'format', label: 'format' },
    { key: 'role', label: 'role' },
    { key: 'file_key', label: 'file_key' },
    { key: 'prefix', label: 'prefix' },
    { key: 'prefix_path', label: 'prefix_path', kind: 'path' },
    { key: 'description', label: 'description' },
  ],
  outputExtra: (context) => (
    <ChangedSection changed={readStringArray(context.outputRecord, 'changed')} />
  ),
  errorMessage: 'Update file failed',
});
