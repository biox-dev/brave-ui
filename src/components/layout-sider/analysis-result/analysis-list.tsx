import { deleteAnalysisApi, pageAnalysisByProjectApi, type AnalysisItem, type AnalysisPageQuery } from "@/api/analysis";
import { LazyListFooter, LazyListSearch, LazyListSentinel, useLazyList } from "@/components/common/lazy-list";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import { useI18n } from "@/hooks/useI18n";
import {
  ANALYSIS_TAB_KEY_PREFIX,
  useActiveWorkspaceResourceId,
  useWorkspaceOpener,
  type WorkspaceOpenTarget,
} from "@/layout/workspace-navigation";
import { formatRelativeTime } from "@/utils/time";
import { DeleteOutlined, EyeOutlined, FileSearchOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, Descriptions, Empty, Popconfirm, Popover, Table, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { FC, useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useSelector } from "react-redux";
import AskAgentButton from "../common/ask-agent-button";
import SiderPanelLayout from "../common/sider-panel-layout";

const statusColor = (status: string) => {
  switch (status) {
    case "succeeded":
    case "success":
    case "finished":
    case "done":
      return "success";
    case "failed":
    case "error":
      return "error";
    case "running":
    case "submitted":
      return "processing";
    case "ready":
    case "pending":
      return "default";
    default:
      return "default";
  }
};

/** 分析运行的人类可读名称：优先 name，其次 analysis_id，最后回退到 id。 */
const analysisDisplayName = (analysis: AnalysisItem) =>
  analysis.name || analysis.analysis_id || `Analysis-${analysis.id}`;

/**
 * 分析运行的「打开方式」统一描述：
 * - Agent 会话页：在右侧 MainTabs 用 analysisReportDetail 视图打开标签；
 * - 其它页面：路由跳转到 /analysis-report/:analysisId。
 *
 * 两种方式渲染的是同一个页面（AnalysisReport → AnalysisToolsComp），
 * 区别只在 analysisId 由 `params.analysisId` 传入还是从路由参数取，
 * 所以标签里看到的内容与「眼睛」按钮跳转的页面完全一致。
 */
const buildAnalysisTarget = (analysis: AnalysisItem): WorkspaceOpenTarget => ({
  view: "analysisReportDetail",
  title: analysisDisplayName(analysis),
  tabKeyPrefix: ANALYSIS_TAB_KEY_PREFIX,
  resourceId: String(analysis.id),
  // 与路由 /analysis-report/:analysisId 及会话资源保持一致：都用 DB 主键。
  params: { analysisId: String(analysis.id) },
  routePath: `/analysis-report/${analysis.id}`,
});

const AnalysisDetailCard = ({ item, locale }: { item: AnalysisItem; locale: string }) => (
  <div style={{ width: 380 }}>
    <Descriptions
      size="small"
      column={1}
      bordered
      items={[
        { key: "analysis_name", label: "Analysis Name", children: item.name || item.analysis_id || "-" },
        { key: "id", label: "ID", children: item.id || "-" },
        { key: "analysis_id", label: "Analysis ID", children: item.analysis_id || "-" },
        { key: "workflow_id", label: "Workflow ID", children: item.workflow_id || "-" },
        { key: "project_id", label: "Project ID", children: item.project_id || "-" },
        {
          key: "job_status",
          label: "Job Status",
          children: item.job_status ? (
            <Tag color={statusColor(item.job_status)}>{item.job_status}</Tag>
          ) : (
            "-"
          ),
        },
        { key: "server_status", label: "Server Status", children: item.server_status || "-" },
        { key: "is_report", label: "Is Report", children: item.is_report ? "Yes" : "No" },
        { key: "cache_type", label: "Cache Type", children: item.cache_type ?? "-" },
        { key: "created_at", label: "Created At", children: formatRelativeTime(item.created_at, locale) },
        { key: "updated_at", label: "Updated At", children: formatRelativeTime(item.updated_at, locale) },
      ]}
    />
  </div>
);

export interface AnalysisListProps {
  title?: string;
  onOk?: (analysis: AnalysisItem) => void;
  onCancel?: () => void;
  close?: () => void;
  // multiple 为 true 时支持一次选择多条，确认时 onOk 收到选中条目数组。
  multiple?: boolean;
  /** 纵向堆叠布局注入的折叠态：折叠时仅保留标题栏。 */
  collapsed?: boolean;
  /** 点击标题栏时切换折叠态（未传入则标题栏不可点击）。 */
  onToggleCollapse?: () => void;
  /** 会话页传入：只展示该会话创建的分析运行。 */
  sessionId?: string;
}

const AnalysisList: FC<AnalysisListProps> = ({ title, onOk, onCancel, close, multiple = false, collapsed = false, onToggleCollapse, sessionId }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const message = useGlobalMessage();
  const { locale } = useI18n();

  // Derive the selected analysis id from the current route so the selection
  // survives a full page refresh.
  const routeSelectedId = useMemo(() => {
    const match = location.pathname.match(/\/analysis-report\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : undefined;
  }, [location.pathname]);
  const { projectId } = useSelector((state: any) => state.user);

  // 当前是否在 Agent 会话页：是则行点击在右侧 MainTabs 打开标签，否则路由跳转。
  const openTarget = useWorkspaceOpener();
  // 会话页右侧正在显示的分析运行也算选中（行高亮与右侧标签保持一致）。
  const workspaceSelectedId = useActiveWorkspaceResourceId(ANALYSIS_TAB_KEY_PREFIX);

  // 作为选择器（通过 invoke 打开）时使用本地选中态，普通模式沿用路由选中态。
  const selectable = Boolean(onOk || onCancel);
  // 本地选中结果用 Map 按点击顺序保存：既能跨分页保留选择，又能保持添加顺序。
  const [picked, setPicked] = useState<Map<string, AnalysisItem>>(new Map());
  const pickedItems = useMemo(() => Array.from(picked.values()), [picked]);
  const isPicked = (id: string) => picked.has(String(id));
  // 选择器模式用本地选中态；普通模式优先看路由（报告页），会话页回退到右侧激活标签。
  const selectedId = selectable ? pickedItems[0]?.id : routeSelectedId ?? workspaceSelectedId;

  // handleSelect 在多选模式下切换选中状态，单选模式下直接替换选中项。
  const handleSelect = (record: AnalysisItem) => {
    setPicked((prev) => {
      if (!multiple) {
        return new Map([[String(record.id), record]]);
      }
      const next = new Map(prev);
      if (next.has(String(record.id))) {
        next.delete(String(record.id));
      } else {
        next.set(String(record.id), record);
      }
      return next;
    });
  };

  const {
    items: data,
    loading,
    loadingMore,
    hasMore,
    total,
    keyword,
    setKeyword,
    reload,
    sentinelRef,
  } = useLazyList<AnalysisItem, AnalysisPageQuery>({
    fetcher: (payload) => {
      const { page, page_size, keyword: kw, ...rest } = payload;
      return pageAnalysisByProjectApi({
        page,
        page_size,
        ...(kw ? { keyword: kw } : {}),
        query: rest,
      }).then((response) => response.data);
    },
    // 会话过滤交给后端 SQL：只请求本会话创建的分析运行。
    query: sessionId ? { session_id: sessionId } : undefined,
    pageSize: 20,
    scopeKey: `${projectId}:${sessionId ?? ""}`,
    // 纵向堆叠折叠时只保留标题栏：停止列表请求，展开后自动恢复。
    enabled: !collapsed,
  });
  const refetch = reload;
  const isLoading = loading;
  const isFetching = loading || loadingMore;

  // 选择列（checkbox / radio）的回调：onChange 只包含当前页的选中项，
  // 因此多选时要把本页被取消勾选的条目从 prev 里移除、再合入本页勾选项，
  // 这样才能保留跨分页的选择。
  const handleSelectRows = (ids: string[], rows: AnalysisItem[]) => {
    setPicked((prev) => {
      if (!multiple) {
        const first = rows[0] ?? (ids[0] ? prev.get(String(ids[0])) : undefined);
        return first ? new Map([[String(first.id), first]]) : new Map();
      }
      const next = new Map(prev);
      data.forEach((item) => {
        const id = String(item.id);
        if (!ids.includes(id)) {
          next.delete(id);
        }
      });
      rows.forEach((row) => next.set(String(row.id), row));
      return next;
    });
  };

  const handleDelete = async (analysis: AnalysisItem) => {
    await deleteAnalysisApi(analysis.id);
    message.success("Deleted successfully");
    refetch();
  };

  /**
   * 打开分析报告：
   * - Agent 会话页 → 右侧 MainTabs 打开 / 聚焦标签（不跳路由，聊天不丢）；
   * - 其它页面 → 路由跳转到 /analysis-report/:analysisId。
   */
  const handleOpen = useCallback(
    (analysis: AnalysisItem) => {
      openTarget(buildAnalysisTarget(analysis));
    },
    [openTarget]
  );

  /** Actions 里的「眼睛」始终路由跳转（与行点击的区别：不依赖当前页面）。 */
  const openAnalysisRoute = useCallback(
    (analysis: AnalysisItem) => {
      navigate(buildAnalysisTarget(analysis).routePath);
    },
    [navigate]
  );

  const handleConfirm = () => {
    if (!onOk || pickedItems.length === 0) {
      return;
    }
    // 多选时回传数组，单选时回传单个对象，保持既有调用方兼容。
    const payload = multiple ? pickedItems : pickedItems[0];
    (onOk as (value: AnalysisItem | AnalysisItem[]) => void)(payload);
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    close?.();
  };

  const columns = useMemo<ColumnsType<AnalysisItem>>(
    () => [
      {
        title: "Analysis Name",
        dataIndex: "name",
        key: "name",
        ellipsis: { showTitle: false },
        render: (name: string, record) => {
          const title = analysisDisplayName(record);
          const meta = [
            record.job_status,
            record.updated_at
              ? formatRelativeTime(record.updated_at, locale)
              : undefined,
              record.scheduler_mode,
          ]
            .filter(Boolean)
            .join(" · ");

          return (
            <div className="project-report-item">
              <FileSearchOutlined className="project-report-item-icon" />
              <div className="project-report-item-text">
                {/* 详情卡片只在鼠标悬停到标题上时显示，避免整行悬停就弹卡。 */}
                <Popover
                  placement="left"
                  mouseEnterDelay={0.2}
                  mouseLeaveDelay={0.1}
                  title={
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <FileSearchOutlined />
                      {title}
                    </span>
                  }
                  content={<AnalysisDetailCard item={record} locale={locale} />}
                >
                  <span className="project-report-item-title">{title}</span>
                </Popover>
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
      // {
      //   title: "Status",
      //   dataIndex: "job_status",
      //   key: "job_status",
      //   width: 96,
      //   render: (status: string) =>
      //     status ? <Tag color={statusColor(status)}>{status}</Tag> : "-",
      // },
      {
        title: "Actions",
        key: "actions",
        width: 120,
        align: "right",
        render: (_, record) => (
          <span
            className="project-report-item-actions"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 把分析运行作为 @analysis:<id> 引用插进 Agent 输入框（Agent 侧用 get_analysis_workflow 解析）。 */}
            <AskAgentButton
              kind="analysis"
              id={record.id}
              label={analysisDisplayName(record)}
            />
            <Tooltip title="Report">
              <Button
                type="text"
                size="small"
                icon={<EyeOutlined />}
                onClick={() => openAnalysisRoute(record)}
              />
            </Tooltip>
            <Popconfirm
              title="Delete selected analysis?"
              onConfirm={() => handleDelete(record)}
            >
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </span>
        ),
      },
    ],
    [locale, openAnalysisRoute]
  );

  return (
    <SiderPanelLayout
      title={title || "Analysis"}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      actions={
        <>
          <LazyListSearch
            value={keyword}
            onChange={setKeyword}
            placeholder="Search analyses"
            className="project-report-panel-search"
          />
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => refetch()}
          />
        </>
      }
      footer={
        selectable ? (
          <>
            {multiple && pickedItems.length > 0 && (
              <span style={{ marginRight: "auto" }}>{pickedItems.length} selected</span>
            )}
            <Button onClick={handleCancel}>Cancel</Button>
            <Button
              type="primary"
              disabled={pickedItems.length === 0}
              onClick={handleConfirm}
            >
              Confirm
            </Button>
          </>
        ) : undefined
      }
    >
      {data.length === 0 && !isLoading ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No analysis"
        />
      ) : (
        <Table<AnalysisItem>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={data}
          loading={isLoading || isFetching}
          pagination={false}
          showHeader={false}
          rowClassName={(record) =>
            isPicked(record.id) || String(record.id) === String(selectedId)
              ? "project-report-row-selected"
              : ""
          }
          rowSelection={
            selectable
              ? {
                type: multiple ? "checkbox" : "radio",
                selectedRowKeys: pickedItems.map((item) => item.id),
                onChange: (keys, rows) =>
                  handleSelectRows(
                    keys.map(String),
                    rows as AnalysisItem[]
                  ),
              }
              : undefined
          }
          onRow={(record) => ({
            onClick: (event) => {
              // 勾选交给选择列，避免点 checkbox 时又触发一次行点击切换。
              if ((event.target as HTMLElement | null)?.closest?.(".ant-table-selection-column")) {
                return;
              }
              selectable ? handleSelect(record) : handleOpen(record);
            },
          })}
        />
      )}
      <LazyListSentinel sentinelRef={sentinelRef} />
      <LazyListFooter
        loadingMore={loadingMore}
        hasMore={hasMore}
        hasItems={data.length > 0}
        total={total}
        labels={{ loading: "Loading more…", noMore: "No more analyses", totalPrefix: "total " }}
      />
    </SiderPanelLayout>
  );
};

export default AnalysisList;
