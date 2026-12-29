import type { FC, ReactNode } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag, PathRow, ToolSection } from '../core/shared';
import { readID, readString } from '../core/utils';

const { Text } = Typography;

/** 脚本概要（get_script 的详情 / create_script、update_script 的写入结果共用展示字段）。 */
export interface ScriptSummary {
  scriptID?: string;
  scriptKey?: string;
  scriptName?: string;
  description?: string;
  scriptType?: string;
  containerTemplateID?: string;
  containerTemplateName?: string;
  scriptFilePath?: string;
  ioSchemaPath?: string;
  readmeFile?: string;
  remoteURL?: string;
}

/** 从 `ScriptWriteResult` 结构化输出解析脚本概要。 */
export function parseScriptWriteSummary(out: Record<string, unknown> | null): ScriptSummary {
  return {
    scriptID: readID(out, 'script_id'),
    scriptKey: readString(out, 'script_key') || undefined,
    scriptName: readString(out, 'script_name') || undefined,
    description: readString(out, 'description') || undefined,
    scriptType: readString(out, 'script_type') || undefined,
    containerTemplateID: readID(out, 'container_template_id'),
    containerTemplateName: readString(out, 'container_template_name') || undefined,
    scriptFilePath: readString(out, 'script_file_path') || undefined,
    ioSchemaPath: readString(out, 'io_schema_path') || undefined,
  };
}

/** 概要是否有任意可展示字段（错误输出的零值结构不渲染空面板）。 */
export function hasScriptSummary(detail: ScriptSummary): boolean {
  return !!(
    detail.scriptID ||
    detail.scriptKey ||
    detail.scriptName ||
    detail.description ||
    detail.scriptType ||
    detail.containerTemplateID ||
    detail.containerTemplateName ||
    detail.scriptFilePath ||
    detail.ioSchemaPath ||
    detail.readmeFile ||
    detail.remoteURL
  );
}

/**
 * 脚本概要块：名称 / ID / 目录名 key / 类型 / 容器模板 / 描述 + 关键文件路径。
 *
 * get_script、create_script、update_script 共用，保证三处展示口径一致。
 */
export const ScriptOverview: FC<{
  summary: ScriptSummary;
  title?: string;
  extra?: ReactNode;
}> = ({ summary, title = 'Script', extra }) => {
  if (!hasScriptSummary(summary)) return null;

  const containerValue =
    summary.containerTemplateName || summary.containerTemplateID
      ? summary.containerTemplateName && summary.containerTemplateID
        ? `${summary.containerTemplateName} #${summary.containerTemplateID}`
        : summary.containerTemplateName ?? `#${summary.containerTemplateID}`
      : undefined;

  const paths = [
    { label: 'Script file', value: summary.scriptFilePath },
    { label: 'IO schema', value: summary.ioSchemaPath },
    { label: 'README', value: summary.readmeFile },
    { label: 'Remote', value: summary.remoteURL },
  ].filter((item): item is { label: string; value: string } => !!item.value);

  return (
    <ToolSection title={title} extra={extra}>
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        <Flex vertical gap={6}>
          {summary.scriptName && (
            <Text strong style={{ fontSize: 14 }}>
              {summary.scriptName}
            </Text>
          )}
          <Flex align="center" gap={6} wrap>
            {summary.scriptID && (
              <MetaTag label="id" value={`#${summary.scriptID}`} mono title="Script ID" />
            )}
            {summary.scriptKey && (
              <MetaTag
                label="key"
                value={summary.scriptKey}
                mono
                title="Script directory key"
              />
            )}
            {summary.scriptType && (
              <MetaTag label="type" value={summary.scriptType} color="blue" />
            )}
            {containerValue && (
              <MetaTag
                label="container"
                value={containerValue}
                mono={!summary.containerTemplateName}
                title="Container template"
              />
            )}
          </Flex>
          {summary.description && (
            <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
              {summary.description}
            </Text>
          )}
        </Flex>
        {paths.length > 0 && (
          <Flex vertical gap={4}>
            {paths.map((item) => (
              <PathRow key={item.label} label={item.label} value={item.value} />
            ))}
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};
