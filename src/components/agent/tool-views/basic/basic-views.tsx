import type { FC } from 'react';
import { Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  MONOSPACE,
  MetaTag,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
  CodePanel,
} from '../core/shared';
import { createDeclarativeToolView } from '../core/fields';
import { ItemCard } from '../core/list';
import { ToolErrorAlert, RawPayloadBlock, readOutputError } from '../core/output';
import {
  prettyValue,
  readBoolean,
  readNumber,
  readRecordArray,
  readString,
} from '../core/utils';

const { Text } = Typography;

export const GetWeatherView = createDeclarativeToolView({
  executingText: 'Fetching weather…',
  inputFields: [
    { key: 'city', label: 'city' },
    { key: 'unit', label: 'unit' },
  ],
  outputFields: [
    { key: 'city', label: 'city' },
    { key: 'temperature', label: 'temperature', kind: 'number' },
    { key: 'unit', label: 'unit' },
    { key: 'condition', label: 'condition', color: 'blue' },
    { key: 'humidity', label: 'humidity', kind: 'number' },
  ],
  errorMessage: 'Get weather failed',
});

export const UIActionView = createDeclarativeToolView({
  executingText: 'Dispatching UI action…',
  inputFields: [
    { key: 'action', label: 'action', color: 'blue' },
    { key: 'path', label: 'path', kind: 'path' },
  ],
  outputFields: [
    { key: 'action', label: 'action', color: 'blue' },
    { key: 'pushed', label: 'pushed', kind: 'boolean', showFalse: true },
    { key: 'path', label: 'path', kind: 'path' },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'UI action failed',
});

export const SaveMemoryView = createDeclarativeToolView({
  executingText: 'Saving memory…',
  inputFields: [
    { key: 'memory_id', label: 'memory', kind: 'id', prefix: '#' },
    { key: 'kind', label: 'kind' },
    { key: 'importance', label: 'importance', kind: 'number' },
    { key: 'content', label: 'content', kind: 'code', maxHeight: '30vh' },
    { key: 'metadata', label: 'metadata', kind: 'json', maxHeight: '24vh' },
  ],
  outputFields: [
    { key: 'memory_id', label: 'memory', kind: 'id', prefix: '#' },
    { key: 'kind', label: 'kind' },
    { key: 'importance', label: 'importance', kind: 'number' },
    { key: 'created', label: 'created', kind: 'boolean', showFalse: true },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'Save memory failed',
});

export const UpdateSessionView = createDeclarativeToolView({
  executingText: 'Updating session…',
  inputFields: [
    { key: 'title', label: 'title' },
    { key: 'resources', label: 'resources', kind: 'tags', color: 'blue' },
    { key: 'container_template_id', label: 'container', kind: 'text' },
  ],
  outputFields: [
    { key: 'session_id', label: 'session', kind: 'id', prefix: '#' },
    { key: 'title', label: 'title' },
    { key: 'resources', label: 'resources', kind: 'tags', color: 'blue' },
    { key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' },
    { key: 'message', label: 'message' },
  ],
  errorMessage: 'Update session failed',
});

export const UpdateProfilePromptView = createDeclarativeToolView({
  executingText: 'Updating profile prompt…',
  inputFields: [
    { key: 'old_string', label: 'old_string', kind: 'code', maxHeight: '24vh' },
    { key: 'new_string', label: 'new_string', kind: 'code', maxHeight: '24vh' },
  ],
  outputFields: [
    { key: 'profile_id', label: 'profile', kind: 'id', prefix: '#' },
    { key: 'name', label: 'name' },
    { key: 'notice', label: 'notice' },
  ],
  errorMessage: 'Update profile prompt failed',
});

/** `agent`：子 Agent 任务（prompt 或 prompts 批量）与其最终回答。 */
export const AgentView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const error = readOutputError(context);
  const input = context.inputRecord;
  const prompt = (readString(input, 'prompt') ?? '').trim();
  const prompts = readRecordArray(input, 'prompts');
  const maxConcurrency = readNumber(input, 'max_concurrency');

  const inputSection = (
    <ToolSection
      title="Sub-agent task"
      extra={
        maxConcurrency !== undefined ? (
          <MetaTag label="max concurrency" value={maxConcurrency} />
        ) : undefined
      }
    >
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        {prompt && <CodePanel text={prompt} maxHeight="24vh" />}
        {prompts.map((item, index) => {
          const name = readString(item, 'name');
          return (
            <ItemCard key={index}>
              <Flex vertical gap={4} style={{ minWidth: 0 }}>
                <Flex align="center" gap={6} wrap>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    task {index + 1}
                  </Text>
                  {name && (
                    <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
                      {name}
                    </Tag>
                  )}
                </Flex>
                <CodePanel text={readString(item, 'prompt') ?? ''} maxHeight="20vh" />
              </Flex>
            </ItemCard>
          );
        })}
        {!prompt && prompts.length === 0 && <ToolPlaceholder text="No prompt" />}
      </Flex>
    </ToolSection>
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Sub-agent">
          <ToolLoading text="Sub-agent is running…" />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  const answer = error ? '' : context.output.trim();
  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Sub-agent failed" message={error} />}
      {inputSection}
      <ToolSection title="Sub-agent answer">
        {answer ? (
          <CodePanel text={answer} maxHeight="50vh" />
        ) : (
          <ToolPlaceholder text={error ? 'No answer' : 'No output'} />
        )}
      </ToolSection>
      <RawPayloadBlock
        inputText={prettyValue(input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** `ask_user`：提问卡片（问题与选项）+ 用户作答文本。 */
export const AskUserView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const title = (readString(input, 'title') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const requestID = readString(input, 'request_id');
  const questions = readRecordArray(input, 'questions');

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <ToolSection
        title="Question"
        extra={requestID ? <MetaTag label="request" value={requestID} mono /> : undefined}
      >
        <Flex vertical gap={10} style={{ minWidth: 0 }}>
          {title && (
            <Text strong style={{ fontSize: 14 }}>
              {title}
            </Text>
          )}
          {description && (
            <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
              {description}
            </Text>
          )}
          {questions.length === 0 ? (
            <ToolPlaceholder text="No questions" />
          ) : (
            questions.map((question, index) => {
              const qid = readString(question, 'id');
              const type = readString(question, 'type');
              const qtitle = readString(question, 'title') ?? `Question ${index + 1}`;
              const qdesc = readString(question, 'description');
              const required = readBoolean(question, 'required') === true;
              const allowCustom = readBoolean(question, 'allow_custom') === true;
              const placeholder = readString(question, 'placeholder');
              const options = readRecordArray(question, 'options');

              return (
                <ItemCard key={qid ?? index}>
                  <Flex vertical gap={8} style={{ minWidth: 0 }}>
                    <Flex align="center" gap={6} wrap>
                      <Text strong style={{ fontSize: 12 }}>
                        {qtitle}
                      </Text>
                      {qid && <MetaTag label="id" value={qid} mono />}
                      {type && <MetaTag label="type" value={type} color="blue" />}
                      {required && <MetaTag value="required" color="red" />}
                      {allowCustom && <MetaTag value="allow custom" color="purple" />}
                    </Flex>
                    {qdesc && (
                      <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
                        {qdesc}
                      </Text>
                    )}
                    {options.length > 0 && (
                      <Flex vertical gap={4} style={{ minWidth: 0 }}>
                        {options.map((option, optionIndex) => {
                          const label = readString(option, 'label') ?? '';
                          const value = readString(option, 'value') ?? '';
                          const optionDesc = readString(option, 'description') ?? '';
                          return (
                            <Flex key={optionIndex} align="baseline" gap={6} wrap>
                              <Tag
                                style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
                              >
                                {label || value}
                              </Tag>
                              {value && value !== label && (
                                <Text
                                  type="secondary"
                                  style={{ fontSize: 11, fontFamily: MONOSPACE }}
                                >
                                  = {value}
                                </Text>
                              )}
                              {optionDesc && (
                                <Text type="secondary" style={{ fontSize: 11 }}>
                                  {optionDesc}
                                </Text>
                              )}
                            </Flex>
                          );
                        })}
                      </Flex>
                    )}
                    {placeholder && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        placeholder: {placeholder}
                      </Text>
                    )}
                  </Flex>
                </ItemCard>
              );
            })
          )}
        </Flex>
      </ToolSection>

      {context.executing ? (
        <ToolSection title="Answer">
          <ToolLoading text="Waiting for user response…" />
        </ToolSection>
      ) : (
        <ToolSection title="Answer">
          {context.output.trim() ? (
            <CodePanel text={context.output.trim()} maxHeight="40vh" />
          ) : (
            <ToolPlaceholder text="No answer" />
          )}
        </ToolSection>
      )}

      <RawPayloadBlock
        inputText={prettyValue(input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};
