import type { FC } from 'react';
import { Flex } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import UnifiedDiff from '@/components/common/unified-diff';
import type { ToolCallViewContext } from '../core/types';
import { CodePanel, ToolPlaceholder, ToolSection } from '../core/shared';
import { prettyValue } from '../core/utils';

type DiffMetadata = { diff: string; additions?: number; removals?: number };

/** 解析 opencode edit / write 工具放在 metadata 里的 diff。 */
function parseDiffMetadata(metadata: unknown): DiffMetadata | null {
  if (typeof metadata !== 'string' || metadata.trim() === '') return null;
  try {
    const parsed = JSON.parse(metadata) as Record<string, unknown>;
    if (typeof parsed.diff !== 'string' || parsed.diff === '') return null;
    return {
      diff: parsed.diff,
      additions: typeof parsed.additions === 'number' ? parsed.additions : undefined,
      removals: typeof parsed.removals === 'number' ? parsed.removals : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * 通用工具视图：没有专属视图的工具都走这里。
 *
 * 上 Input（入参 JSON / 原文）+ 下 Output（结果正文），
 * edit / write 这类带 metadata.diff 的结果改用 Diff 呈现。
 */
const GenericToolView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const inputText = prettyValue(context.inputRecord ?? context.input);
  const outputText = context.output.trim();
  // metadata 里的 diff 只用于 edit / write 类结果；错误结果不再展示 diff。
  const diffMeta = context.isError ? null : parseDiffMetadata(context.metadata);

  return (
    <Flex vertical gap={12}>
      <ToolSection title="Input">
        {inputText ? (
          <CodePanel text={inputText} />
        ) : (
          <ToolPlaceholder text="No input" />
        )}
      </ToolSection>

      <ToolSection title="Output">
        {context.executing ? (
          <Flex align="center" gap={6} style={{ padding: '4px 0' }}>
            <LoadingOutlined style={{ color: '#1677ff' }} />
            <ToolPlaceholder text="Executing..." />
          </Flex>
        ) : diffMeta ? (
          <UnifiedDiff diff={diffMeta.diff} bordered={false} maxHeight="40vh" />
        ) : outputText ? (
          <CodePanel text={outputText} tone={context.isError ? 'danger' : 'default'} />
        ) : (
          <ToolPlaceholder text="No output" />
        )}
      </ToolSection>
    </Flex>
  );
};

export default GenericToolView;
