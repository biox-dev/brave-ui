import { Button, Card, Divider, Empty, Progress, Spin, Typography } from "antd";
import { FC, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoadingOutlined, RedoOutlined } from "@ant-design/icons";
import { useComponentStore } from "@/event-bus/stores/components";
import { http } from "@/api/client/http";
import { useI18n } from "@/hooks/useI18n";
import AnalysisWorkflowPreview from "./analysis-workflow-preview";
import "./analysis-node-snapshot.css";
const STATUS_ORDER = [
    "pending",
    "ready",
    "submitted",
    "running",
    "cached",
    "done",
    "failed"
    // "skipped"

];

/** 状态色点：窄面板下用颜色区分状态，文字由 CSS 负责省略。 */
const STATUS_COLOR: Record<string, string> = {
    pending: "#8c8c8c",
    ready: "#1677ff",
    submitted: "#722ed1",
    running: "#13c2c2",
    cached: "#faad14",
    done: "#52c41a",
    failed: "#ff4d4f",
};

/** 事件驱动刷新的合并窗口：短时间内连续收到多个事件只请求一次。 */
const EVENT_REFRESH_DEBOUNCE_MS = 300;


const AnalysisNodeSnapshot: FC<any> = ({ analysis_id, onSelectScriptNode, selectedScriptDbId }) => {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const { locale } = useI18n()
    const zh = locale !== "en_US"

    // 用 ref 读取最新 analysis_id，避免事件回调拿到过期闭包。
    const analysisIdRef = useRef(analysis_id);
    analysisIdRef.current = analysis_id;
    // 请求序号：只接受最后一次请求的响应，丢弃乱序返回的旧数据。
    const reqSeqRef = useRef(0);
    // 事件刷新去抖计时器。
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    /**
     * 拉取快照。silent = true 时不切换 loading，因此不会出现 Spin 遮罩
     * （用于后端事件触发的后台刷新）。
     */
    const loadData = useCallback(async (options?: { silent?: boolean }) => {
        const id = analysisIdRef.current;
        if (!id) return;
        const silent = options?.silent === true;
        const seq = ++reqSeqRef.current;
        if (!silent) setLoading(true);
        try {
            const resp = await http.post("/analysis-runtime/snapshot", {
                analysis_id: id
            })
            // 已被更新的请求取代（或已切换 analysis_id），丢弃这次结果。
            if (seq !== reqSeqRef.current) return;
            setData(resp.data);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [])

    /** 事件触发的静默刷新：合并窗口内的多次调用只执行一次。 */
    const scheduleSilentRefresh = useCallback(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            debounceRef.current = null;
            void loadData({ silent: true });
        }, EVENT_REFRESH_DEBOUNCE_MS);
    }, [loadData])

    useEffect(() => {
        analysisIdRef.current = analysis_id;
        if (analysis_id) {
            void loadData();
        }
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
                debounceRef.current = null;
            }
        };
    }, [analysis_id, loadData])

    const { register, unregister } = useComponentStore();

    const instance = useMemo(() => {
        return {
            analysisDone: (args: any) => {
                console.log("AnalysisNodeSnapshot analysisDone", args)
                scheduleSilentRefresh()

            },
            analysisStarted: (args: any) => {
                console.log("AnalysisNodeSnapshot analysisStarted", args)
                scheduleSilentRefresh()
            },
        }
    }, [scheduleSilentRefresh])

    useEffect(() => {

        register("analysis", analysis_id, instance);
        return () => {
            unregister("analysis", analysis_id, instance);
        }
    }, [analysis_id, instance, register, unregister]);

    if (!analysis_id) {
        return <Empty description="No analysis ID provided" />
    }


    const statusCount = data?.status_count || {};
    const completionPercent = Number(data?.completion_percent || 0);
    const running = Boolean(data?.running_info);
    const failed = !running && data?.status === "failed";
    const stateText = !data
        ? (zh ? "加载中" : "Loading")
        : running
            ? (zh ? "分析进行中" : "Analysis Running")
            : failed
                ? (zh ? "分析失败" : "Analysis Failed")
                : (zh ? "分析已完成" : "Analysis Completed");
    // 按照预定义顺序展示状态，未定义状态排在后面
    const statusItems = Object.entries(statusCount).sort(([a], [b]) => {
        const aIndex = STATUS_ORDER.indexOf(a);
        const bIndex = STATUS_ORDER.indexOf(b);
        const safeA = aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex;
        const safeB = bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex;
        return safeA - safeB;
    });

    return <Card
        className="analysis-snapshot"
        title={zh ? "分析快照" : "Analysis Snapshot"}
        size="small"
        variant="borderless"
        style={{ boxShadow: "none" }}
        extra={<Button onClick={() => { void loadData(); }} icon={<RedoOutlined />} size="small" loading={loading} />}
    >
        <Spin spinning={loading} tip={zh ? "正在加载快照数据..." : "Loading snapshot data..."}>
            <div className="analysis-snapshot-head">
                <span className="analysis-snapshot-state">
                    {!data || running
                        ? <Spin indicator={<LoadingOutlined spin />} size="small" />
                        : <span
                            className="analysis-snapshot-state-dot"
                            style={{ background: failed ? "#ff4d4f" : "#52c41a" }}
                        />}
                    <Typography.Text type="secondary" ellipsis>{stateText}</Typography.Text>
                </span>
                <Typography.Text strong className="analysis-snapshot-percent">{completionPercent}%</Typography.Text>
            </div>
            <Progress
                percent={Math.max(0, Math.min(100, completionPercent))}
                status={running ? "active" : data?.status === "done" ? "success" : "normal"}
                size="small"
            />

            <div className="analysis-snapshot-stats">
                {statusItems.map(([key, value]) => (
                    <div className="analysis-snapshot-stat" key={key}>
                        <span
                            className="analysis-snapshot-stat-dot"
                            style={{ background: STATUS_COLOR[key] || "#1677ff" }}
                        />
                        <Typography.Text
                            type="secondary"
                            className="analysis-snapshot-stat-label"
                            title={key}
                            style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                        >
                            {key}
                        </Typography.Text>
                        <span className="analysis-snapshot-stat-value">{Number(value || 0)}</span>
                    </div>
                ))}
            </div>

            {/* 运行态 DAG 预览：与工作流编辑页同一套画布，只读并显示每个节点的 job 状态。 */}
            {data?.dag_definition?.nodes?.length ? (
                <>
                    <Divider style={{ margin: "12px 0 8px" }} />
                    <div className="analysis-snapshot-dag-title">
                        <Typography.Text strong>{zh ? "运行态流程" : "Runtime DAG"}</Typography.Text>
                        {data?.workflow_name ? (
                            // CSS 省略 + 原生 title：避免 antd ellipsis 测量在 React 19 下的无限循环崩溃（antd#53869）。
                            <Typography.Text
                                type="secondary"
                                title={data.workflow_name}
                                style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                            >
                                {data.workflow_name}
                            </Typography.Text>
                        ) : null}
                    </div>
                    <AnalysisWorkflowPreview
                        dag={data.dag_definition}
                        activeScriptDbId={selectedScriptDbId}
                        onNodeClick={(nodeData: any) => {
                            const scriptDbId = nodeData?.script_db_id
                            if (!scriptDbId) return
                            onSelectScriptNode?.(String(scriptDbId))
                        }}
                    />
                </>
            ) : null}
        </Spin>
    </Card>
}

export default AnalysisNodeSnapshot;