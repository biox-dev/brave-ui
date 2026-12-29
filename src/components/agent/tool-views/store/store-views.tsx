import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag, PathRow } from '../core/shared';
import type { FieldSpec } from '../core/fields';
import { createDeclarativeToolView } from '../core/fields';
import { ItemCard, createListToolView } from '../core/list';
import {
  readBoolean,
  readID,
  readNumber,
  readString,
  readStringArray,
} from '../core/utils';

const { Text } = Typography;

/** 组件仓库列表项卡片（`page_store` 的 stores[]，即 StoreItem）。 */
const StoreCard: FC<{ item: Record<string, unknown>; index: number }> = ({ item, index }) => {
  const storeID = readID(item, 'store_id');
  const name = readString(item, 'name') || (storeID ? `Store #${storeID}` : `Store ${index + 1}`);
  const storeType = readString(item, 'store_type');
  const description = readString(item, 'description');
  const category = readString(item, 'category');
  const tags = readStringArray(item, 'tags');
  const storePath = readString(item, 'store_path');
  const installed = readBoolean(item, 'installed') === true;
  const installedID = readID(item, 'installed_id');

  return (
    <ItemCard>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          <Text strong style={{ fontSize: 12 }}>
            {name}
          </Text>
          {storeID && <MetaTag label="id" value={`#${storeID}`} mono title="Store ID" />}
          {storeType && <MetaTag label="type" value={storeType} color="blue" />}
          {category && <MetaTag label="category" value={category} />}
          {installed ? (
            <MetaTag value="installed" color="success" />
          ) : (
            <MetaTag value="not installed" />
          )}
          {installedID && <MetaTag label="installed" value={`#${installedID}`} mono />}
        </Flex>
        {tags.length > 0 && (
          <Flex align="center" gap={4} wrap>
            {tags.map((tag) => (
              <MetaTag key={tag} value={tag} />
            ))}
          </Flex>
        )}
        {description && (
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
        {storePath && <PathRow label="Path" value={storePath} labelWidth={52} />}
      </Flex>
    </ItemCard>
  );
};

/** `page_store`：组件仓库分页查询。 */
export const PageStoreView = createListToolView({
  title: 'Store',
  executingText: 'Loading store components…',
  emptyText: 'No matching store components',
  itemsKey: 'stores',
  errorTitle: 'Page store failed',
  itemKey: (item) => readID(item, 'store_id'),
  filters: (input) => {
    const storeType = (readString(input, 'store_type') ?? '').trim();
    const keywords = (readString(input, 'keywords') ?? '').trim();
    const page = readNumber(input, 'page');
    const pageSize = readNumber(input, 'page_size');
    const sortBy = (readString(input, 'sort_by') ?? '').trim();
    const sortOrder = (readString(input, 'sort_order') ?? '').trim();
    return [
      { label: 'type', value: storeType },
      { label: 'keywords', value: keywords },
      { label: 'page', value: page !== undefined && page > 0 ? String(page) : undefined },
      {
        label: 'page_size',
        value: pageSize !== undefined && pageSize > 0 ? String(pageSize) : undefined,
      },
      {
        label: 'sort',
        value: sortBy ? `${sortBy}${sortOrder ? ` ${sortOrder}` : ''}` : undefined,
      },
    ];
  },
  renderItem: (item, index) => <StoreCard item={item} index={index} />,
});

/** `get_store`：按主键查看组件仓库详情。 */
export const GetStoreView = createDeclarativeToolView({
  executingText: 'Loading store component…',
  inputFields: [{ key: 'store_id', label: 'store', kind: 'id', prefix: '#' }],
  outputFields: [
    { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
    { key: 'store_type', label: 'store_type', color: 'blue' },
    { key: 'name', label: 'name' },
    { key: 'description', label: 'description', kind: 'code', maxHeight: '30vh' },
    { key: 'category', label: 'category' },
    { key: 'tags', label: 'tags', kind: 'tags' },
    { key: 'store_path', label: 'store_path', kind: 'path' },
    { key: 'remote_url', label: 'remote_url', kind: 'path' },
    { key: 'img', label: 'img', kind: 'path' },
    { key: 'log', label: 'log', kind: 'code', maxHeight: '30vh' },
    { key: 'created_at', label: 'created_at' },
    { key: 'updated_at', label: 'updated_at' },
  ],
  errorMessage: 'Get store failed',
});

/** `download_store`：从远程 git 仓库下载组件到本地 store。 */
export const DownloadStoreView = createDeclarativeToolView({
  executingText: 'Downloading store component…',
  inputFields: [{ key: 'url', label: 'url', kind: 'path' }],
  outputFields: [
    { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
    { key: 'path', label: 'path', kind: 'path' },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'Download store failed',
});

/** `redownload_store`：按 store_id 重新拉取远程更新。 */
export const ReDownloadStoreView = createDeclarativeToolView({
  executingText: 'Updating store component from remote…',
  inputFields: [{ key: 'store_id', label: 'store', kind: 'id', prefix: '#' }],
  outputFields: [
    { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
    { key: 'up_to_date', label: 'up_to_date', kind: 'boolean', showFalse: true },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'Re-download store failed',
});

/** publish_workflow / publish_script 共用的发布结果字段。 */
const STORE_PUBLISH_FIELDS: FieldSpec[] = [
  { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
  { key: 'store_type', label: 'store_type', color: 'blue' },
  { key: 'store_name', label: 'store_name' },
  { key: 'store_path', label: 'store_path', kind: 'path' },
  { key: 'pushed', label: 'pushed', kind: 'boolean', showFalse: true },
  { key: 'up_to_date', label: 'up_to_date', kind: 'boolean', showFalse: true },
  { key: 'component_id', label: 'component_id' },
];

/** `publish_workflow`：把本地工作流发布到 store。 */
export const PublishWorkflowView = createDeclarativeToolView({
  executingText: 'Publishing workflow to store…',
  inputFields: [
    { key: 'workflow_id', label: 'workflow', kind: 'id', prefix: '#' },
    { key: 'message', label: 'message' },
  ],
  outputFields: STORE_PUBLISH_FIELDS,
  errorMessage: 'Publish workflow failed',
});

/** `publish_script`：把本地脚本发布到 store。 */
export const PublishScriptView = createDeclarativeToolView({
  executingText: 'Publishing script to store…',
  inputFields: [
    { key: 'script_id', label: 'script', kind: 'id', prefix: '#' },
    { key: 'message', label: 'message' },
  ],
  outputFields: STORE_PUBLISH_FIELDS,
  errorMessage: 'Publish script failed',
});

/** `publish_store_remote`：把 store 推送到远程 git 仓库。 */
export const PublishStoreRemoteView = createDeclarativeToolView({
  executingText: 'Publishing store to remote…',
  inputFields: [
    { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
    { key: 'url', label: 'url', kind: 'path' },
  ],
  outputFields: [
    { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
    { key: 'url', label: 'url', kind: 'path' },
    { key: 'branch', label: 'branch' },
    { key: 'published', label: 'published', kind: 'boolean', showFalse: true },
    { key: 'pushed', label: 'pushed', kind: 'boolean', showFalse: true },
    { key: 'up_to_date', label: 'up_to_date', kind: 'boolean', showFalse: true },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'Publish store remote failed',
});

/** install_workflow / install_script 共用的安装结果字段。 */
const STORE_INSTALL_FIELDS: FieldSpec[] = [
  { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
  { key: 'store_path', label: 'store_path', kind: 'path' },
  { key: 'target_dir', label: 'target_dir', kind: 'path' },
  { key: 'component_id', label: 'component_id' },
  { key: 'installed_id', label: 'installed_id', kind: 'id', prefix: '#' },
  { key: 'installed_script_count', label: 'scripts', kind: 'number' },
  { key: 'container_template_spec_count', label: 'template specs', kind: 'number' },
  { key: 'container_template_definition_count', label: 'template definitions', kind: 'number' },
];

/** `install_workflow`：从 store 安装工作流到当前项目。 */
export const InstallWorkflowView = createDeclarativeToolView({
  executingText: 'Installing workflow from store…',
  inputFields: [{ key: 'store_id', label: 'store', kind: 'id', prefix: '#' }],
  outputFields: STORE_INSTALL_FIELDS,
  errorMessage: 'Install workflow failed',
});

/** `install_script`：从 store 安装脚本到当前项目（create 控制是否新建）。 */
export const InstallScriptView = createDeclarativeToolView({
  executingText: 'Installing script from store…',
  inputFields: [
    { key: 'store_id', label: 'store', kind: 'id', prefix: '#' },
    { key: 'create', label: 'create', kind: 'boolean', showFalse: true },
  ],
  outputFields: STORE_INSTALL_FIELDS,
  errorMessage: 'Install script failed',
});
