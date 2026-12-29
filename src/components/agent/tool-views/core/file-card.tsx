import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import { ItemCard } from './list';
import { MetaTag, PathRow } from './shared';
import { formatBytes, readID, readNumber, readString } from './utils';

const { Text } = Typography;

/**
 * 文件摘要卡片：`list_file` 的 files[] 与 `get_analysis_node` 的 output_files[] 共用。
 *
 * 两个接口的字段集合略有差异（list_file 带 dataset / storage，节点产物带 file_key /
 * created_at），这里按「字段存在才展示」统一渲染，保证两处展示口径一致、信息不丢。
 */
export const FileCard: FC<{ item: Record<string, unknown>; index: number }> = ({
  item,
  index,
}) => {
  const fileID = readID(item, 'file_id');
  const fileName =
    readString(item, 'file_name') || readString(item, 'path') || `File ${index + 1}`;
  const path = readString(item, 'path');
  const format = readString(item, 'format');
  const role = readString(item, 'role');
  const datasetID = readID(item, 'dataset_id');
  const datasetName = readString(item, 'dataset_name');
  const analysisNodeID = readID(item, 'analysis_node_id');
  const sizeText = formatBytes(readNumber(item, 'size'));
  const md5 = readString(item, 'md5');
  const storage = readString(item, 'storage');
  const fileKey = readString(item, 'file_key');
  const createdAt = readString(item, 'created_at');
  const description = readString(item, 'description');
  const prefix = readString(item, 'prefix');
  const prefixPath = readString(item, 'prefix_path');

  return (
    <ItemCard>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          <Text strong style={{ fontSize: 12 }}>
            {fileName}
          </Text>
          {fileID && <MetaTag label="id" value={`#${fileID}`} mono title="File ID" />}
          {format && <MetaTag value={format} color="blue" />}
          {role && <MetaTag label="role" value={role} />}
          {fileKey && <MetaTag label="key" value={fileKey} mono />}
          {sizeText && (
            <MetaTag label="size" value={sizeText} title={String(readNumber(item, 'size'))} />
          )}
        </Flex>
        {path && <PathRow label="Path" value={path} labelWidth={52} />}
        <Flex align="center" gap={6} wrap>
          {datasetID && (
            <MetaTag
              label="dataset"
              value={datasetName ? `${datasetName} #${datasetID}` : `#${datasetID}`}
            />
          )}
          {analysisNodeID && <MetaTag label="node" value={`#${analysisNodeID}`} mono />}
          {storage && <MetaTag label="storage" value={storage} />}
          {prefix && <MetaTag label="prefix" value={prefix} mono />}
          {md5 && <MetaTag label="md5" value={md5} mono />}
          {createdAt && <MetaTag label="created" value={createdAt} />}
        </Flex>
        {prefixPath && <PathRow label="Prefix" value={prefixPath} labelWidth={52} />}
        {description && (
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
      </Flex>
    </ItemCard>
  );
};
