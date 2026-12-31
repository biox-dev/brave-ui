import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Flex, Popconfirm, Spin, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CommentOutlined,
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router';
import { useSelector } from 'react-redux';
import { LazyListSearch, useLazyList } from '@/components/common/lazy-list';
import { useI18n } from '@/hooks/useI18n';
import {
  deleteConversationApi,
  pageConversationApi,
  type AgentConversationItem,
  type AgentConversationPageQuery,
} from '@/api/agent';
import {
  PAGE_SIZE,
  ensureAgentConversations,
  loadAgentConversations,
  loadMoreAgentConversations,
  removeAgentConversation,
  setAgentConversationKeyword,
  updateAgentConversationTitle,
  useAgentConversationStore,
} from '@/components/agent/agent-conversation-store';
import { BROADCAST_ID, useComponentStore } from '@/event-bus/stores/components';
import {
  closeAgentWorkspaceTab,
  openAgentWorkspaceTab,
  useAgentWorkspace,
} from '@/layout/agent-workspace-store';
import { formatRelativeTime } from '@/utils/time';
import SiderPanelLayout from '../common/sider-panel-layout';
import './agent-session-list.css';

/** 子智能体在右侧工作区里的标签 key 前缀（最终 key = `${PREFIX}:${childSessionId}`）。 */
const CHILD_TAB_KEY_PREFIX = 'agentChildSession';

/** 实时刷新：与 SessionResourceStack 同一 category（multi-instance），复用资源变更推送。 */
const CHILD_REALTIME_CATEGORY = 'agent-session-resource';
const CHILD_REALTIME_METHOD = 'sessionResourcesChanged';

/**
 * 从 pathname 解析当前 Agent 会话 ID。
 *
 * 左侧面板由布局层渲染（不在 `/session/:sessionId` 的路由元素内），因此拿不到
 * `useParams()`，只能从地址解析。与路由保持一致：`/session/:sessionId?`。
 */
const parseAgentSessionId = (pathname: string): string | undefined => {
  const path = (pathname || '').split('?')[0].split('#')[0];
  const match = /^\/session(?:\/([^/]+))?\/?$/.exec(path);
  if (!match?.[1]) {
    return undefined;
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
};

/**
 * 真正处于执行中的任务状态。
 *
 * 注意不能只看 `current_task_id` 是否非 0：用户取消 / 失败但保留检查点时后端会保留该
 * 指针（用于 Continue），需要结合 `active_task_status` 才能判断是否在运行。
 */
const RUNNING_TASK_STATUSES = new Set(['running', 'waiting_permission']);

const taskStatusOf = (item: AgentConversationItem): string =>
  (item.active_task_status ?? '').trim();

const isSessionRunning = (item: AgentConversationItem): boolean =>
  RUNNING_TASK_STATUSES.has(taskStatusOf(item));

const conversationTitle = (
  item: AgentConversationItem,
  fallbackPrefix?: string
): string => {
  const title = item.title?.trim();
  if (title) {
    return title;
  }
  if (fallbackPrefix) {
    return `${fallbackPrefix} ${item.id.slice(-6)}`;
  }
  return item.id;
};

/** 关键字输入防抖（毫秒）。 */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * 「Agent 会话」列表面板：左侧活动栏的项目级会话列表与会话结果面板的「子智能体」
 * 分区共用同一个组件。
 *
 * - 项目级模式（不传 sessionId）：会话按项目维度展示（后端按当前激活项目过滤，
 *   不再限定发起人），因此每条会话额外显示发起人用户名。列表采用懒加载：滚动到
 *   底部自动加载下一页；顶部搜索框按标题 / 用户名做服务端关键字搜索，结果按
 *   updated_at 倒序。点击会话 → `/session/:sessionId`；New Chat → `/session`。
 * - 子智能体模式（传入 sessionId）：只展示该会话派生的子会话（`parent_session_id`），
 *   点击条目在会话页右侧工作区打开嵌入版聊天标签（与父会话聊天并存，不跳路由）。
 *   此模式使用本地懒加载列表，不读写项目级会话列表的共享 store。
 */
export interface AgentSessionListProps {
  /** 纵向堆叠布局注入的折叠态：折叠时仅保留标题栏。 */
  collapsed?: boolean;
  /** 点击标题栏时切换折叠态（未传入则标题栏不可点击）。 */
  onToggleCollapse?: () => void;
  /** 会话结果面板传入：只展示该会话派生的子智能体（parent_session_id = sessionId）。 */
  sessionId?: string;
}

const AgentSessionList: FC<AgentSessionListProps> = ({
  collapsed = false,
  onToggleCollapse,
  sessionId,
}) => {
  const { locale } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const activeSessionId = parseAgentSessionId(pathname);
  // 子智能体模式：会话结果面板传入 sessionId 时，列表只展示该会话派生的子会话。
  const isChildMode = Boolean(sessionId);

  // 项目级会话列表（共享 store：左侧面板与聊天页共享同一份数据）。
  const conversations = useAgentConversationStore((state) => state.conversations);
  const loading = useAgentConversationStore((state) => state.loading);
  const loadingMore = useAgentConversationStore((state) => state.loadingMore);
  const loaded = useAgentConversationStore((state) => state.loaded);
  const hasMore = useAgentConversationStore((state) => state.hasMore);
  const total = useAgentConversationStore((state) => state.total);
  const storeKeyword = useAgentConversationStore((state) => state.keyword);
  const [keyword, setKeyword] = useState(storeKeyword);

  // 子智能体列表（本地懒加载）：按 parent_session_id 只拉本会话派生的子会话。
  // 复用会话列表接口与行样式，与项目级列表的共享 store 相互隔离。
  const childList = useLazyList<AgentConversationItem, AgentConversationPageQuery>({
    fetcher: (payload) =>
      pageConversationApi(payload).then((response) => response.data),
    query: sessionId ? { parent_session_id: sessionId } : undefined,
    pageSize: PAGE_SIZE,
    scopeKey: sessionId ?? '',
    enabled: isChildMode && !collapsed,
  });
  // 实时推送回调里读取最新的 reload（关键字变化后 reload 引用会变）。
  const childReloadRef = useRef(childList.reload);
  childReloadRef.current = childList.reload;

  // 切换父会话时清空子智能体搜索关键字，避免上一个会话的关键字过滤掉新会话的子会话。
  const resetChildKeyword = childList.setKeyword;
  useEffect(() => {
    resetChildKeyword('');
  }, [resetChildKeyword, sessionId]);

  // 按模式合并数据源，渲染分支保持同一套。
  const items = isChildMode ? childList.items : conversations;
  const listLoading = isChildMode ? childList.loading : loading;
  const listLoadingMore = isChildMode ? childList.loadingMore : loadingMore;
  const listHasMore = isChildMode ? childList.hasMore : hasMore;
  const listTotal = isChildMode ? childList.total : total;
  const listKeyword = isChildMode ? childList.keyword : keyword;
  const setListKeyword = isChildMode ? childList.setKeyword : setKeyword;
  const showInitialSpin = isChildMode
    ? childList.loading && items.length === 0
    : !loaded && loading;

  // 正在删除的会话 ID：只让对应行的删除按钮转圈，避免整张列表重渲染。
  const [deletingId, setDeletingId] = useState<string | undefined>(undefined);

  // 只在挂载时加载一次（已加载过则跳过）。
  // 不要监听 pathname：切换会话 / New Chat 都不改变列表数据，刷新由真正改变数据的
  // 动作（新建会话 / 轮次结束 / fork，见 agent-chat.tsx）显式触发。
  // 子智能体模式走独立的 useLazyList，不触碰共享 store。
  useEffect(() => {
    if (isChildMode) {
      return;
    }
    void ensureAgentConversations();
  }, [isChildMode]);

  // 切换项目后会话列表属于旧项目（后端按当前激活项目过滤），需要重新拉取。
  // 首次加载（"" → 项目 ID）不在这里刷新，交由上面的 ensureAgentConversations 处理。
  const projectId = useSelector(
    (state: { user: { projectId?: string } }) => state.user.projectId
  );
  const prevProjectIdRef = useRef(projectId);
  useEffect(() => {
    if (isChildMode) {
      return;
    }
    const prev = prevProjectIdRef.current;
    prevProjectIdRef.current = projectId;
    if (!prev || !projectId || prev === projectId) {
      return;
    }
    void loadAgentConversations();
  }, [isChildMode, projectId]);

  const { register, unregister } = useComponentStore();

  // 项目级列表：会话标题异步生成后后端广播，增量更新标题缓存。
  const realtimeInstance = useMemo(
    () => ({
      sessionTitleUpdated: (args?: any) => {
        // 后端以字符串下发 session_id（雪花 ID 超出 JS 安全整数范围）。
        const sessionID = String(args?.session_id ?? '').trim();
        const title = String(args?.title ?? '').trim();
        if (sessionID && title) {
          updateAgentConversationTitle(sessionID, title);
        }
      },
    }),
    []
  );
  useEffect(() => {
    if (isChildMode) {
      return;
    }
    register('agent-session', BROADCAST_ID, realtimeInstance);
    return () => unregister('agent-session', BROADCAST_ID, realtimeInstance);
  }, [isChildMode, register, unregister, realtimeInstance]);

  // 子智能体模式：Agent 每次派生子 Agent 都会追加 agent 资源并触发一次资源变更推送，
  // 这里与 SessionResourceStack 并列注册同一 category 的实例（multi-instance）。
  const childRealtimeInstance = useMemo(
    () => ({
      [CHILD_REALTIME_METHOD]: () => {
        if (!collapsed) {
          void childReloadRef.current();
        }
      },
    }),
    [collapsed]
  );
  useEffect(() => {
    if (!isChildMode || !sessionId) {
      return;
    }
    register(CHILD_REALTIME_CATEGORY, sessionId, childRealtimeInstance);
    return () =>
      unregister(CHILD_REALTIME_CATEGORY, sessionId, childRealtimeInstance);
  }, [childRealtimeInstance, isChildMode, register, sessionId, unregister]);

  // 输入防抖后交给 store 做服务端搜索（重置到第一页）；子智能体模式由 useLazyList 处理。
  useEffect(() => {
    if (isChildMode) {
      return;
    }
    const timer = window.setTimeout(() => {
      void setAgentConversationKeyword(keyword);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [isChildMode, keyword]);

  // 底部哨兵：进入视口即追加下一页（项目级列表；子智能体模式用 useLazyList 的 sentinelRef）。
  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }
    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMoreAgentConversations();
        }
      },
      { rootMargin: '160px' }
    );
    observerRef.current.observe(node);
  }, []);
  useEffect(() => () => observerRef.current?.disconnect(), []);

  // 子智能体模式下，右侧工作区里正在展示的子会话也算选中（行高亮与激活标签一致）。
  const workspace = useAgentWorkspace(isChildMode ? sessionId : undefined);
  const activeChildId =
    isChildMode && workspace.active.startsWith(`${CHILD_TAB_KEY_PREFIX}:`)
      ? workspace.active.slice(CHILD_TAB_KEY_PREFIX.length + 1)
      : undefined;

  const labels = {
    title: isChildMode
      ? locale === 'en_US'
        ? 'Sub agents'
        : '子智能体'
      : locale === 'en_US'
        ? 'Agent Sessions'
        : '智能体会话',
    newChat: locale === 'en_US' ? 'New Chat' : '新建会话',
    refresh: locale === 'en_US' ? 'Refresh sessions' : '刷新会话',
    empty: isChildMode
      ? locale === 'en_US'
        ? 'No sub agents yet'
        : '暂无子智能体'
      : locale === 'en_US'
        ? 'No sessions yet'
        : '暂无会话',
    emptySubAgents:
      locale === 'en_US'
        ? 'Sub agents spawned by the agent tool will appear here.'
        : 'Agent 通过 agent 工具派生的子智能体会出现在这里。',
    search: isChildMode
      ? locale === 'en_US'
        ? 'Search sub agents'
        : '搜索子智能体'
      : locale === 'en_US'
        ? 'Search sessions'
        : '搜索会话',
    loadingMore: locale === 'en_US' ? 'Loading more…' : '加载中…',
    noMore: locale === 'en_US' ? 'No more sessions' : '没有更多会话',
    total: locale === 'en_US' ? 'total' : '共',
    unknownUser: locale === 'en_US' ? 'Unknown user' : '未知用户',
    delete: locale === 'en_US' ? 'Delete session' : '删除会话',
    deleteConfirm:
      locale === 'en_US'
        ? 'Delete this session? Its messages, tasks and related data will be removed. Generated scripts/workflows are kept.'
        : '确定删除该会话？消息、任务等关联数据将一并删除，已生成的脚本 / 工作流等资源会保留。',
    deleteOk: locale === 'en_US' ? 'Delete' : '删除',
    deleteCancel: locale === 'en_US' ? 'Cancel' : '取消',
  };

  const itemTitle = (item: AgentConversationItem): string =>
    conversationTitle(
      item,
      isChildMode ? (locale === 'en_US' ? 'Sub agent' : '子智能体') : undefined
    );

  const handleOpen = useCallback(
    (item: AgentConversationItem) => {
      if (isChildMode && sessionId) {
        // 子智能体：在父会话右侧工作区打开嵌入版聊天标签（不跳路由，父会话聊天不丢）。
        openAgentWorkspaceTab(sessionId, {
          key: `${CHILD_TAB_KEY_PREFIX}:${item.id}`,
          title: conversationTitle(
            item,
            locale === 'en_US' ? 'Sub agent' : '子智能体'
          ),
          view: 'agentChat',
          params: { conversationId: item.id, embedded: true },
        });
        return;
      }
      navigate(`/session/${encodeURIComponent(item.id)}`);
    },
    [isChildMode, locale, navigate, sessionId]
  );

  const handleDelete = useCallback(
    async (item: AgentConversationItem) => {
      setDeletingId(item.id);
      try {
        if (isChildMode && sessionId) {
          await deleteConversationApi(item.id);
          // 正在右侧工作区打开的子会话标签一并关闭，避免停留在已删除的会话上。
          closeAgentWorkspaceTab(sessionId, `${CHILD_TAB_KEY_PREFIX}:${item.id}`);
          void childReloadRef.current();
        } else {
          await removeAgentConversation(item.id);
        }
        // 删除的是当前打开的会话时，回到新建会话页，避免停留在已删除的会话上。
        if (item.id === activeSessionId) {
          navigate('/session', { replace: true });
        }
      } catch {
        // 错误由全局拦截器提示（如会话仍有正在执行的一轮任务时返回 409）。
      } finally {
        setDeletingId(undefined);
      }
    },
    [activeSessionId, isChildMode, navigate, sessionId]
  );

  const handleRefresh = () => {
    if (isChildMode) {
      void childList.reload();
      return;
    }
    void loadAgentConversations();
  };

  const metaText = (item: AgentConversationItem): string => {
    const time = item.updated_at
      ? formatRelativeTime(item.updated_at, locale)
      : '';
    const user = item.username?.trim();
    if (user && time) {
      return `${user} · ${time}`;
    }
    return user || time;
  };

  // 当前选中行：子智能体模式取右侧工作区激活标签，项目级模式取路由会话 ID。
  const selectedId = isChildMode ? activeChildId : activeSessionId;

  // 行结构与 analysis-list / analysis-result-list 等资源面板保持同一套标记：
  // project-report-item（图标 + 标题 + 元信息）+ project-report-item-actions（悬停 /
  // 选中行显示的动作），选中行用 project-report-row-selected，由 .project-report-panel
  // 主题统一渲染（选中背景 + 左侧 2px 高亮条）。
  const columns: ColumnsType<AgentConversationItem> = [
    {
      title: labels.title,
      dataIndex: 'title',
      key: 'title',
      ellipsis: { showTitle: false },
      render: (_: unknown, item) => {
        const title = itemTitle(item);
        const meta = metaText(item) || labels.unknownUser;
        const running = isSessionRunning(item);
        const waiting = running && taskStatusOf(item) === 'waiting_permission';
        return (
          <div className="project-report-item">
            <CommentOutlined className="project-report-item-icon" />
            <div className="project-report-item-text">
              <span className="project-report-item-title" title={title}>
                {title}
              </span>
              <span className="project-report-item-meta" title={meta}>
                <UserOutlined className="agent-session-item-meta-user" />
                {meta}
              </span>
            </div>
            {running && (
              <span
                className={`agent-session-item-dot${waiting ? ' is-waiting' : ''}`}
                aria-hidden
              />
            )}
          </div>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 44,
      align: 'right',
      render: (_: unknown, item) => (
        <span
          className="project-report-item-actions"
          onClick={(event) => event.stopPropagation()}
        >
          <Popconfirm
            title={labels.deleteConfirm}
            okText={labels.deleteOk}
            cancelText={labels.deleteCancel}
            okButtonProps={{ danger: true }}
            placement="left"
            onConfirm={() => handleDelete(item)}
          >
            <Button
              type="text"
              size="small"
              danger
              icon={<DeleteOutlined />}
              aria-label={labels.delete}
              loading={deletingId === item.id}
            />
          </Popconfirm>
        </span>
      ),
    },
  ];

  return (
    <SiderPanelLayout
      className="agent-session-list"
      bodyClassName="agent-session-list-body"
      title={labels.title}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      actions={
        <>
          <LazyListSearch
            value={listKeyword}
            onChange={setListKeyword}
            placeholder={labels.search}
            className="project-report-panel-search"
          />
          <Tooltip title={labels.refresh}>
            <Button
              size="small"
              type="text"
              icon={<ReloadOutlined spin={listLoading} />}
              aria-label={labels.refresh}
              onClick={handleRefresh}
            />
          </Tooltip>
          {!isChildMode && (
            <Tooltip title={labels.newChat}>
              <Button
                size="small"
                type="text"
                icon={<PlusOutlined />}
                aria-label={labels.newChat}
                onClick={() => navigate('/session')}
              />
            </Tooltip>
          )}
        </>
      }
    >
      {showInitialSpin ? (
        <Flex justify="center" style={{ padding: 24 }}>
          <Spin size="small" />
        </Flex>
      ) : items.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            isChildMode && !listKeyword.trim()
              ? labels.emptySubAgents
              : labels.empty
          }
          style={{ marginTop: 24 }}
        />
      ) : (
        <>
          <Table<AgentConversationItem>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={items}
            pagination={false}
            showHeader={false}
            rowClassName={(record) =>
              record.id === selectedId ? 'project-report-row-selected' : ''
            }
            onRow={(record) => ({
              onClick: () => handleOpen(record),
            })}
          />
          <div
            ref={isChildMode ? childList.sentinelRef : sentinelRef}
            className="agent-session-list-sentinel"
            aria-hidden
          />
          {listLoadingMore ? (
            <div className="agent-session-list-footer">
              <Spin size="small" />
              <span>{labels.loadingMore}</span>
            </div>
          ) : !listHasMore ? (
            <div className="agent-session-list-footer">
              {labels.noMore}
              {listTotal > 0 ? ` · ${labels.total} ${listTotal}` : ''}
            </div>
          ) : null}
        </>
      )}
    </SiderPanelLayout>
  );
};

export default AgentSessionList;
