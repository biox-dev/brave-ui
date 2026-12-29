import type { FC } from 'react';
import { Flex } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MetaTag, ToolLoading } from '../core/shared';
import { TaskStatusBlock } from '../core/task';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import { readBoolean, readNumber, readString } from '../core/utils';

/** 任务查询入参摘要：task_type / task_id / timeout。 */
const TaskInputTags: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const taskType = (readString(input, 'task_type') ?? '').trim();
  const taskID = (readString(input, 'task_id') ?? '').trim();
  const timeout = readNumber(input, 'timeout_seconds');
  if (!taskType && !taskID && timeout === undefined) return null;

  return (
    <Flex align="center" gap={6} wrap>
      {taskType && <MetaTag label="task_type" value={taskType} color="blue" />}
      {taskID && <MetaTag label="task" value={`#${taskID}`} mono title="Task ID" />}
      {timeout !== undefined && timeout > 0 && (
        <MetaTag label="timeout" value={`${timeout}s`} />
      )}
    </Flex>
  );
};

/** 任务查询视图的共用骨架（get_task / wait_task）。 */
const TaskView: FC<{
  context: ToolCallViewContext;
  waiting: boolean;
}> = ({ context, waiting }) => {
  const title = waiting ? 'Wait task' : 'Get task';
  const out = context.outputRecord;
  const error = readOutputError(context);
  const timedOut = readBoolean(out, 'timed_out') === true;

  const output = out ? (
    <TaskStatusBlock
      out={out}
      title="Task"
      extra={
        timedOut ? (
          <MetaTag value="timed out" color="warning" title="Timeout reached before task finished" />
        ) : undefined
      }
    />
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={context.inputRecord ? <TaskInputTags context={context} /> : undefined}
      output={output}
      executing={
        <ToolLoading text={waiting ? 'Waiting for task to finish…' : 'Querying task status…'} />
      }
      errorTitle={`${title} failed`}
    />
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
