import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import { MetaTag, PathRow } from '../core/shared';
import { createDeclarativeToolView } from '../core/fields';
import { createListToolView, ItemCard } from '../core/list';
import { ErrorsBlock } from '../core/result';
import { readID, readString, readStringArray } from '../core/utils';

const { Text } = Typography;

const DATASET_OUTPUT_FIELDS = [
  { key: 'dataset_id', label: 'dataset', kind: 'id' as const, prefix: '#' },
  { key: 'dataset_name', label: 'name' },
  { key: 'description', label: 'description' },
  { key: 'path', label: 'path', kind: 'path' as const },
];

const DatasetCard: FC<{ item: Record<string, unknown>; index: number }> = ({ item, index }) => {
  const datasetID = readID(item, 'dataset_id');
  const name = readString(item, 'dataset_name') || `Dataset ${index + 1}`;
  const description = readString(item, 'description');
  const path = readString(item, 'path');

  return (
    <ItemCard>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          <Text strong style={{ fontSize: 12 }}>
            {name}
          </Text>
          {datasetID && <MetaTag label="id" value={`#${datasetID}`} mono title="Dataset ID" />}
        </Flex>
        {description && (
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
        {path && <PathRow label="Path" value={path} labelWidth={52} />}
      </Flex>
    </ItemCard>
  );
};

/** `list_dataset`：当前项目数据集列表。 */
export const ListDatasetView = createListToolView({
  title: 'Datasets',
  executingText: 'Loading datasets…',
  emptyText: 'No datasets',
  itemsKey: 'datasets',
  errorTitle: 'List datasets failed',
  itemKey: (item) => readID(item, 'dataset_id'),
  renderItem: (item, index) => <DatasetCard item={item} index={index} />,
});

export const GetDatasetView = createDeclarativeToolView({
  executingText: 'Loading dataset…',
  inputFields: [{ key: 'dataset_id', label: 'dataset', kind: 'id', prefix: '#' }],
  outputFields: DATASET_OUTPUT_FIELDS,
  errorMessage: 'Get dataset failed',
});

export const CreateDatasetView = createDeclarativeToolView({
  executingText: 'Creating dataset…',
  inputFields: [
    { key: 'dataset_name', label: 'dataset_name' },
    { key: 'dataset_key', label: 'dataset_key' },
    { key: 'description', label: 'description' },
    { key: 'metadata', label: 'metadata', kind: 'json', maxHeight: '24vh' },
  ],
  outputFields: DATASET_OUTPUT_FIELDS,
  errorMessage: 'Create dataset failed',
});

export const UpdateDatasetView = createDeclarativeToolView({
  executingText: 'Updating dataset…',
  inputFields: [
    { key: 'dataset_id', label: 'dataset', kind: 'id', prefix: '#' },
    { key: 'dataset_name', label: 'dataset_name' },
    { key: 'dataset_key', label: 'dataset_key' },
    { key: 'description', label: 'description' },
    { key: 'metadata', label: 'metadata', kind: 'json', maxHeight: '24vh' },
  ],
  outputFields: DATASET_OUTPUT_FIELDS,
  errorMessage: 'Update dataset failed',
});

export const AddFileToDatasetView = createDeclarativeToolView({
  executingText: 'Adding file to dataset…',
  inputFields: [
    { key: 'dataset_id', label: 'dataset', kind: 'id', prefix: '#' },
    { key: 'path', label: 'path', kind: 'path' },
    { key: 'role', label: 'role' },
    { key: 'file_name', label: 'file_name' },
    { key: 'parent_id', label: 'parent', kind: 'id', prefix: '#' },
    { key: 'prefix', label: 'prefix' },
    { key: 'is_dir', label: 'is_dir', kind: 'boolean', showFalse: true },
    { key: 'is_copy', label: 'is_copy', kind: 'boolean', showFalse: true },
  ],
  outputFields: [
    { key: 'dataset_id', label: 'dataset', kind: 'id', prefix: '#' },
    { key: 'file_id', label: 'file', kind: 'id', prefix: '#' },
    { key: 'file_name', label: 'file_name' },
    { key: 'file_path', label: 'file_path', kind: 'path' },
    { key: 'role', label: 'role' },
    { key: 'format', label: 'format' },
    { key: 'size', label: 'size', kind: 'number' },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'Add file to dataset failed',
});

export const ImportDatasetDirFilesView = createDeclarativeToolView({
  executingText: 'Importing dataset directory…',
  inputFields: [
    { key: 'dataset_id', label: 'dataset', kind: 'id', prefix: '#' },
    { key: 'role', label: 'role' },
  ],
  outputFields: [
    { key: 'dataset_id', label: 'dataset', kind: 'id', prefix: '#' },
    { key: 'total', label: 'total', kind: 'number' },
    { key: 'imported', label: 'imported', kind: 'number' },
    { key: 'skipped', label: 'skipped', kind: 'number' },
    { key: 'failed', label: 'failed', kind: 'number' },
  ],
  outputExtra: (context) => {
    const errors = readStringArray(context.outputRecord, 'errors');
    const message = (readString(context.outputRecord, 'message') ?? '').trim();
    return (
      <Flex vertical gap={10} style={{ minWidth: 0 }}>
        {message && <Alert type="info" showIcon message={message} />}
        <ErrorsBlock errors={errors} />
      </Flex>
    );
  },
  errorMessage: 'Import dataset files failed',
});
