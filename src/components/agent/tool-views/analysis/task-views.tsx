import type { FC } from 'react';
import { Flex } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MetaTag, ToolLoading, ToolPlaceholder, ToolSection } from '../core/shared';
import { TaskStatusBlock } from '../core/task';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import { prettyValue, readBoolean, readNumber, readString } from '../core/utils';

/** 任务查询入参摘要：task_type / task_id / timeout。 */
const TaskInput: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const taskType = (readString(input, 'task_type') ?? '').trim();
  const taskID = (readString(input, 'task_id') ?? '').trim();
  const timeout = readNumber(input, 'timeout_seconds');
  if (!taskType && !taskID && timeout === undefined) return null;

  return (
    <ToolSection title="Input">
      <Flex align="center" gap={6} wrap>
        {taskType && <MetaTag label="task_type" value={taskType} color="blue" />}
        {taskID && <MetaTag label="task" value={`#${taskID}`} mono title="Task ID" />}
        {timeout !== undefined && timeout > 0 && (
          <MetaTag label="timeout" value={`${timeout}s`} />
        )}
      </Flex>
    </ToolSection>
  );
};

/** 任务查询视图的共用骨架（get_task / wait_task）。 */
const TaskView: FC<{
  context: ToolCallViewContext;
  waiting: boolean;
}> = ({ context, waiting }) => {
  const title = waiting ? 'Wait task' : 'Get task';

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Task">
          <ToolLoading text={waiting ? 'Waiting for task to finish…' : 'Querying task status…'} />
        </ToolSection>
        <TaskInput context={context} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <TaskInput context={context} />
        <ToolSection title="Task">
          <ToolPlaceholder text="No output" />
        </ToolSection>
      </Flex>
    );
  }

  const out = context.outputRecord;
  const error = readOutputError(context);
  const timedOut = readBoolean(out, 'timed_out') === true;

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <TaskInput context={context} />
      {error && <ToolErrorAlert title={`${title} failed`} message={error} />}
      {out ? (
        <TaskStatusBlock
          out={out}
          title="Task"
          extra={
            timedOut ? (
              <MetaTag value="timed out" color="warning" title="Timeout reached before task finished" />
            ) : undefined
          }
        />
      ) : (
        <ToolSection title="Output">
          <ToolPlaceholder text="No structured task status" />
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

/** `get_task`：按 task_type + task_id 查询异步任务状态快照。 */
export const GetTaskView: FC<{ context: ToolCallViewContext }> = ({ context }) => (
  <TaskView context={context} waiting={false} />
);

/** `wait_task`：等待异步任务进入终态（或超时）。 */
export const WaitTaskView: FC<{ context: ToolCallViewContext }> = ({ context }) => (
  <TaskView context={context} waiting />
);
