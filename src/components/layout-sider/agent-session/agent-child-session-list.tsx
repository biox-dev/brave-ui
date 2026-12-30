import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ReloadOutlined, RobotOutlined } from '@ant-design/icons';
import {
  listAgentSessionChildrenApi,
  type AgentSessionChildItem,
} from '@/api/agent';
import { useI18n } from '@/hooks/useI18n';
import { formatRelativeTime } from '@/utils/time';
import { useComponentStore } from '@/event-bus/stores/components';
import {
  openAgentWorkspaceTab,
  useAgentWorkspace,
} from '@/layout/agent-workspace-store';
import SiderPanelLayout from '../common/sider-panel-layout';

/** 子 Agent 在右侧工作区里的标签 key 前缀（最终 key = `${PREFIX}:${childSessionId}`）。 */
const CHILD_TAB_KEY_PREFIX = 'agentChildSession';

/** 实时刷新：与 SessionResourceStack 同一 cateogry，复用后端的资源变更推送。 */
const REALTIME_CATEGORY = 'agent-session-resource';
const REALTIME_METHOD = 'sessionResourcesChanged';


const childTitle = (item: AgentSessionChildItem): string =>
  (item.title ?? '').trim() || `Sub agent ${item.id.slice(-6)}`;

export interface AgentChildSessionListProps {
  /** 纵向堆叠布局注入的折叠态：折叠时仅保留标题栏。 */
  collapsed?: boolean;
  /** 点击标题栏时切换折叠态（未传入则标题栏不可点击）。 */
  onToggleCollapse?: () => void;
  /** 会话页传入：展示该会话派生的子 Agent（/agent/session/children）。 */
  sessionId?: string;
}

/**
 * 会话结果面板的「子 Agent」分区。
 *
 * 数据源是独立的 /agent/session/children 接口（子 Agent 在父任务内执行，
 * 子会话没有独立的任务行，列表只含静态信息；实时进度在打开的子会话嵌入视图里呈现）。
 * 分区是否展示由 Session.Resources 里的 agent 类型决定，Agent 每次派生子 Agent
 * 都会追加该类型并触发一次资源变更推送，列表随之补上新条目。
 *
 * 点击条目在会话页右侧工作区打开一个嵌入版聊天标签（复用主会话的 AgentChat：
 * 历史消息 + 实时流），与「从聊天内容打开工具详情」同一套 MainTabs 机制
 * （openAgentWorkspaceTab）。
 */
const AgentChildSessionList: FC<AgentChildSessionListProps> = ({
  collapsed = false,
  onToggleCollapse,
  sessionId,
}) => {
  const { locale } = useI18n();
  const [children, setChildren] = useState<AgentSessionChildItem[]>([]);
  const [loading, setLoading] = useState(false);
  // 请求序号：切换会话 / 触发刷新时让旧请求的响应直接作废。
  const seqRef = useRef(0);

  const load = useCallback(async () => {
    if (!sessionId) {
      setChildren([]);
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    try {
      const resp = await listAgentSessionChildrenApi(sessionId);
      if (seq !== seqRef.current) {
        return;
      }
      setChildren(Array.isArray(resp.data) ? resp.data : []);
    } catch {
      // 错误提示由 http 拦截器统一展示。
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [sessionId]);

  // 展开 / 切换会话时加载；折叠时跳过（展开时 effect 重新触发）。
  useEffect(() => {
    if (!collapsed) {
      void load();
    }
  }, [collapsed, load]);

  // 实时刷新：Agent 每次创建子 Agent 都会追加 agent 资源并触发一次资源变更推送，
  // 这里与 SessionResourceStack 并列注册同一 category 的实例（multi-instance）。
  const { register, unregister } = useComponentStore();
  useEffect(() => {
    if (!sessionId) {
      return;
    }
    const instance = {
      [REALTIME_METHOD]: () => {
        if (!collapsed) {
          void load();
        }
      },
    };
    register(REALTIME_CATEGORY, sessionId, instance);
    return () => unregister(REALTIME_CATEGORY, sessionId, instance);
  }, [collapsed, load, register, sessionId, unregister]);

  // 右侧工作区里正在展示的子 Agent（行高亮与激活标签保持一致）。
  const workspace = useAgentWorkspace(sessionId);
  const activeChildKey = useMemo(() => {
    const prefix = `${CHILD_TAB_KEY_PREFIX}:`;
    return workspace.active.startsWith(prefix) ? workspace.active : undefined;
  }, [workspace.active]);

  // 打开（或聚焦）子 Agent 的嵌入聊天标签：同一子会话重复点击只聚焦。
  const handleOpen = useCallback(
    (item: AgentSessionChildItem) => {
      if (!sessionId) {
        return;
      }
      openAgentWorkspaceTab(sessionId, {
        key: `${CHILD_TAB_KEY_PREFIX}:${item.id}`,
        title: childTitle(item),
        view: 'agentChat',
        params: { conversationId: item.id, embedded: true },
      });
    },
    [sessionId],
  );

  const labels = useMemo(
    () => ({
      title: locale === 'en_US' ? 'Sub agents' : '子智能体',
      refresh: locale === 'en_US' ? 'Refresh sub agents' : '刷新子智能体',
      empty: locale === 'en_US' ? 'No sub agents yet' : '暂无子智能体',
      emptyHint:
        locale === 'en_US'
          ? 'Sub agents spawned by the agent tool will appear here.'
          : 'Agent 通过 agent 工具派生的子智能体会出现在这里。',
    }),
    [locale],
  );

  // 行结构与 analysis-list / analysis-result-list 等资源面板保持同一套标记：
  // project-report-item（图标 + 标题 + 元信息），选中行用 project-report-row-selected
  // 由 .project-report-panel 主题统一渲染（选中背景 + 左侧 2px 高亮条）。
  const columns = useMemo<ColumnsType<AgentSessionChildItem>>(
    () => [
      {
        title: labels.title,
        dataIndex: 'title',
        key: 'title',
        ellipsis: { showTitle: false },
        render: (_: unknown, record) => {
          const meta = [
            (record.model ?? '').trim() || (record.provider ?? '').trim(),
            record.updated_at
              ? formatRelativeTime(record.updated_at, locale)
              : '',
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <div className="project-report-item">
              <RobotOutlined className="project-report-item-icon" />
              <div className="project-report-item-text">
                <span
                  className="project-report-item-title"
                  title={childTitle(record)}
                >
                  {childTitle(record)}
                </span>
                {meta && (
                  <span className="project-report-item-meta" title={meta}>
                    {meta}
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
    ],
    [labels.title, locale],
  );

  return (
    <SiderPanelLayout
      title={labels.title}
      titleExtra={children.length > 0 ? String(children.length) : undefined}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      actions={
        <Tooltip title={labels.refresh}>
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined />}
            loading={loading}
            aria-label={labels.refresh}
            onClick={() => void load()}
          />
        </Tooltip>
      }
    >
      {!sessionId ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={labels.empty} />
      ) : children.length === 0 && !loading ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={labels.emptyHint}
        />
      ) : (
        <Table<AgentSessionChildItem>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={children}
          loading={loading}
          pagination={false}
          showHeader={false}
          rowClassName={(record) =>
            `${CHILD_TAB_KEY_PREFIX}:${record.id}` === activeChildKey
              ? 'project-report-row-selected'
              : ''
          }
          onRow={(record) => ({
            onClick: () => handleOpen(record),
          })}
        />
      )}
    </SiderPanelLayout>
  );
};

export default AgentChildSessionList;
