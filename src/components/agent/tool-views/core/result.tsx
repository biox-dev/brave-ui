import type { FC } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import { CodePanel, ToolPlaceholder, ToolSection } from './shared';
import { RESOURCE_FILE_LABELS } from './resource-files';

const { Text } = Typography;

/**
 * 写入类工具输出的 changed 字段标签行（create_* / update_*）。
 *
 * `file:<资源文件>` 形式会用统一的可读名展示（如 `file:readme` → `file:README`）。
 */
export const ChangedFields: FC<{ changed?: string[] }> = ({ changed }) => {
  if (!changed || changed.length === 0) return null;
  return (
    <Flex align="center" gap={6} wrap>
      {changed.map((item) => {
        const filePrefix = 'file:';
        if (item.startsWith(filePrefix)) {
          const fileKey = item.slice(filePrefix.length);
          const label = RESOURCE_FILE_LABELS[fileKey] ?? fileKey;
          return (
            <Tag
              key={item}
              color="blue"
              style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
            >
              file:{label}
            </Tag>
          );
        }
        return (
          <Tag key={item} style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
            {item}
          </Tag>
        );
      })}
    </Flex>
  );
};

/** 写入类工具输出的 warnings（如 workflow.json 重新生成失败等非致命提示）。 */
export const WarningsBlock: FC<{ warnings?: string[]; title?: string }> = ({
  warnings,
  title,
}) => {
  if (!warnings || warnings.length === 0) return null;
  return (
    <Alert
      type="warning"
      showIcon
      message={title ?? (warnings.length === 1 ? 'Warning' : `Warnings (${warnings.length})`)}
      description={
        <Flex vertical gap={4}>
          {warnings.map((warning, index) => (
            <span key={index} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              • {warning}
            </span>
          ))}
        </Flex>
      }
    />
  );
};

/** 批量操作 / 导入类工具输出的 errors（逐条失败原因）。 */
export const ErrorsBlock: FC<{ errors?: string[]; title?: string }> = ({ errors, title }) => {
  if (!errors || errors.length === 0) return null;
  return (
    <Alert
      type="error"
      showIcon
      message={title ?? (errors.length === 1 ? 'Error' : `Errors (${errors.length})`)}
      description={
        <Flex vertical gap={4}>
          {errors.map((error, index) => (
            <span key={index} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              • {error}
            </span>
          ))}
        </Flex>
      }
    />
  );
};

/** 写入类工具输出的 changed 字段区块（标题 + ChangedFields）。 */
export const ChangedSection: FC<{ changed?: string[] }> = ({ changed }) => {
  if (!changed || changed.length === 0) return null;
  return (
    <ToolSection title="Changed">
      <ChangedFields changed={changed} />
    </ToolSection>
  );
};

/**
 * 写入类工具入参里的文件编辑详细信息：
 * `file` + `content`（整体覆盖）或 `old_string` → `new_string`（唯一文本替换）。
 */
export const FileEditInput: FC<{
  file?: string;
  content?: string;
  oldString?: string;
  newString?: string;
}> = ({ file, content, oldString, newString }) => {
  const hasContent = content !== undefined;
  const hasReplace = (oldString ?? '') !== '' || (newString ?? '') !== '';
  if (!file && !hasContent && !hasReplace) return null;

  const fileLabel = file ? RESOURCE_FILE_LABELS[file] ?? file : '';
  const contentText = content ?? '';

  return (
    <ToolSection
      title="File edit"
      extra={
        <>
          {fileLabel && (
            <Tag
              color="geekblue"
              style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
            >
              {fileLabel}
            </Tag>
          )}
          {hasContent ? (
            <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>Overwrite</Tag>
          ) : hasReplace ? (
            <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>Replace</Tag>
          ) : null}
        </>
      }
    >
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        {hasContent ? (
          contentText.trim() === '' ? (
            <ToolPlaceholder text="Empty content (overwrite file with empty text)" />
          ) : (
            <CodePanel text={contentText} maxHeight="40vh" />
          )
        ) : hasReplace ? (
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              old_string
            </Text>
            <CodePanel
              text={oldString ?? ''}
              maxHeight="24vh"
              style={{ background: '#fff1f0', border: '1px solid #ffa39e', color: '#820014' }}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              new_string
            </Text>
            <CodePanel
              text={newString ?? ''}
              maxHeight="24vh"
              style={{ background: '#f6ffed', border: '1px solid #b7eb8f', color: '#135200' }}
            />
          </Flex>
        ) : (
          <ToolPlaceholder text="No file content in input" />
        )}
      </Flex>
    </ToolSection>
  );
};
