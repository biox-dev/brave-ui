import { Button, Empty, Popconfirm, Skeleton, Table, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  PlusOutlined,
  RedoOutlined,
  ReloadOutlined,
  RobotOutlined,
} from "@ant-design/icons";
import { FC, useCallback, useEffect, useRef, useState } from "react";
import {
  createAISummaryApi,
  deleteAISummaryApi,
  listAISummaryByOwnerApi,
  regenerateAISummaryApi,
  type AISummaryItem,
  type AISummaryOwnerType,
  type AISummaryStatus,
} from "@/api/ai-summary";
import type { AgentProfileItem } from "@/api/agent";
import { invoke } from "@/core/ui-system/invokeV2";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import { useI18n } from "@/hooks/useI18n";
import { useComponentStore } from "@/event-bus/stores/components";
import SiderPanelLayout from "@/components/layout-sider/common/sider-panel-layout";
import { formatRelativeTime } from "@/utils/time";

// 类型统一在 @/api/ai-summary 中定义，这里再导出以兼容既有引用。
export type { AISummaryItem, AISummaryOwnerType, AISummaryStatus };

const STATUS_COLOR_MAP: Record<AISummaryStatus, string> = {
  pending: "default",
  generating: "processing",
  success: "success",
  failed: "error",
};

export interface AISummaryPanelProps {
  /** 摘要所属对象类型：analysis 或 analysis_node。 */
  ownerType: AISummaryOwnerType;
  /** 摘要所属对象 ID（Analysis.ID 或 AnalysisNode.ID）。 */
  ownerId?: string | number;
  /** 变化时重新拉取列表，用于外部创建/重新生成后刷新。 */
  refreshKey?: number;
  /** 摘要中相对图片/链接的前缀（正文在摘要详情弹窗内按 ID 解析）。 */
  prefix?: string;
}

/**
 * AI 摘要面板：与 AnalysisNodeAppSessionRender 同一套紧凑面板风格
 * （SiderPanelLayout + project-report 行样式）。
 *
 * - 默认收起，只有展开时才请求 /ai-summary/list；
 * - 点击行打开摘要详情弹窗（invoke.aiSummaryDetail）；
 * - 行尾图标按钮提供 Task / Input / Update / Regenerate / Delete。
 */
const AISummaryPanel: FC<AISummaryPanelProps> = ({ ownerType, ownerId, refreshKey = 0 }) => {
  const [items, setItems] = useState<AISummaryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [creating, setCreating] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const message = useGlobalMessage();
  const { locale } = useI18n();
  const { register, unregister } = useComponentStore();

  const hasOwner = ownerId !== undefined && ownerId !== null && ownerId !== "";

  const load = useCallback(async () => {
    if (ownerId === undefined || ownerId === null || ownerId === "") {
      setItems([]);
      setLoaded(false);
      return;
    }
    setLoading(true);
    try {
      const res = await listAISummaryByOwnerApi(ownerType, ownerId);
      setItems(res.data ?? []);
      setLoaded(true);
    } catch {
      // 错误提示已由 http 响应拦截器统一处理。
    } finally {
      setLoading(false);
    }
  }, [ownerType, ownerId]);

  // 切换归属对象：清空旧数据并重新收起。
  useEffect(() => {
    setItems([]);
    setLoaded(false);
    setCollapsed(true);
  }, [ownerType, ownerId]);

  // 只有展开请求：首次展开才加载，收起状态下不发请求。
  useEffect(() => {
    if (!collapsed && !loaded && !loading) {
      void load();
    }
  }, [collapsed, loaded, loading, load]);

  // 外部 refreshKey 变化：展开态立即重拉；收起态作废缓存，等下次展开再拉。
  const lastRefreshKey = useRef(refreshKey);
  useEffect(() => {
    if (lastRefreshKey.current === refreshKey) {
      return;
    }
    lastRefreshKey.current = refreshKey;
    if (collapsed) {
      setLoaded(false);
      return;
    }
    void load();
  }, [refreshKey, collapsed, load]);

  useEffect(() => {
    if (ownerId === undefined || ownerId === null || ownerId === "") {
      return;
    }
    const id = String(ownerId);
    const instance = {
      refresh: () => {
        if (collapsed) {
          setLoaded(false);
          return;
        }
        void load();
      },
    };
    register("ai-summary", id, instance);
    return () => {
      unregister("ai-summary", id, instance);
    };
  }, [ownerType, ownerId, collapsed, load, register, unregister]);

  const handleCreate = async () => {
    if (!hasOwner) {
      return;
    }

    setCreating(true);
    try {
      // 创建前由用户选择生成摘要使用的 Agent Profile（取消则放弃创建）。
      let selected: AgentProfileItem | undefined;
      try {
        selected = (await invoke.agentProfileSelect.openAsync(
          { selectable: true },
          { title: "Select Agent Profile", width: 1100, footer: null }
        )) as AgentProfileItem | undefined;
      } catch {
        return;
      }

      await createAISummaryApi({
        owner_id: String(ownerId),
        owner_type: ownerType,
        profile_id: selected?.id ?? "",
        profile: selected?.name ?? "",
      });
      message.success("AI summary created");
      await load();
    } catch {
      // ignore
    } finally {
      setCreating(false);
    }
  };

  const handleRegenerate = async (id: string) => {
    try {
      await regenerateAISummaryApi(id);
      message.success("AI summary regenerated");
      await load();
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAISummaryApi(id);
      message.success("AI summary deleted");
      await load();
    } catch {
      // ignore
    }
  };

  const handleUpdate = async (item: AISummaryItem) => {
    try {
      await invoke.aiSummaryUpdate.openAsync(
        {
          id: item.id,
          title: item.title,
          content: item.content,
          profileId: item.profile_id,
          profile: item.profile,
        },
        { title: "Update AI Summary", width: 520, footer: null }
      );
      await load();
    } catch {
      // 用户取消或提交失败，无需额外处理。
    }
  };

  const handleViewInput = (id: string) => {
    invoke.aiSummaryInput.open(
      { summaryId: id },
      { title: "AI Summary Input", width: 720, footer: null }
    );
  };

  const handleOpenDetail = (item: AISummaryItem) => {
    invoke.aiSummaryDetail.open(
      { summary_id: item.id },
      { title: item.title || `Summary-${item.id}`, width: 960, footer: null }
    );
  };

  const columns: ColumnsType<AISummaryItem> = [
    {
      title: "Summary",
      dataIndex: "title",
      ellipsis: { showTitle: false },
      render: (_: unknown, record) => {
        const text = record.title || `Summary-${record.id}`;
        const meta = [
          record.profile,
          record.updated_at ? formatRelativeTime(record.updated_at, locale) : undefined,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <div className="project-report-item">
            <RobotOutlined className="project-report-item-icon" />
            <div className="project-report-item-text">
              <Tooltip placement="topLeft" title={text}>
                <span className="project-report-item-title">{text}</span>
              </Tooltip>
              {meta && (
                <span className="project-report-item-meta" title={meta}>
                  {meta}
                </span>
              )}
            </div>
            <Tag
              color={STATUS_COLOR_MAP[record.status] ?? "default"}
              style={{ marginInlineEnd: 0 }}
            >
              {record.status}
            </Tag>
          </div>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      width: 140,
      align: "right",
      render: (_: unknown, record) => (
        <span className="project-report-item-actions" onClick={(e) => e.stopPropagation()}>
          {record.task_id && record.task_id !== "0" && (
            <Tooltip title="Task">
              <Button
                type="text"
                size="small"
                icon={<HistoryOutlined />}
                onClick={() =>
                  invoke.aiSummaryTask.open(
                    { taskId: record.task_id as string },
                    { width: 720, title: "AI Summary Task", footer: null }
                  )
                }
              />
            </Tooltip>
          )}
          <Tooltip title="Input">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleViewInput(record.id)}
            />
          </Tooltip>
          <Tooltip title="Update">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => void handleUpdate(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Regenerate this summary?"
            onConfirm={() => void handleRegenerate(record.id)}
          >
            <Tooltip title="Regenerate">
              <Button type="text" size="small" icon={<RedoOutlined />} />
            </Tooltip>
          </Popconfirm>
          <Popconfirm
            title="Delete this summary?"
            onConfirm={() => void handleDelete(record.id)}
          >
            <Tooltip title="Delete">
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </span>
      ),
    },
  ];

  if (!hasOwner) {
    return null;
  }

  return (
    <SiderPanelLayout
      title="AI Summary"
      titleExtra={loaded ? <span className="sider-panel-count">{items.length}</span> : undefined}
      collapsed={collapsed}
      onToggleCollapse={() => setCollapsed((prev) => !prev)}
      actions={
        <>
          <Tooltip title="Create AI Summary">
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined />}
              loading={creating}
              onClick={handleCreate}
            />
          </Tooltip>
          <Tooltip title="Refresh">
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={() => {
                if (collapsed) {
                  // 收起时点刷新：先展开，lazy effect 会自动加载。
                  setLoaded(false);
                  setCollapsed(false);
                  return;
                }
                void load();
              }}
            />
          </Tooltip>
        </>
      }
    >
      {loading && !loaded ? (
        <Skeleton active paragraph={{ rows: 2 }} />
      ) : items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No AI summary yet" />
      ) : (
        <Table<AISummaryItem>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={items}
          pagination={false}
          showHeader={false}
          loading={loading}
          onRow={(record) => ({ onClick: () => handleOpenDetail(record) })}
        />
      )}
    </SiderPanelLayout>
  );
};

export default AISummaryPanel;
