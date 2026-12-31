import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, App, Button, Card, Flex, Input, Popconfirm, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { DeleteOutlined, DownloadOutlined, ReloadOutlined, PlayCircleOutlined } from "@ant-design/icons";
import { useAnalysisNodePageQuery } from "@/hooks/usePaginationV2";
import type { AnalysisNodeItem } from "@/api/analysis";
import { deleteAnalysisNodeApi, exportAnalysisNodesZipApi } from "@/api/analysis";
import { useStoreRender } from "@/context/render/RenderProvider";
import AnalysisNodeDetails from "./analysis-nodes-report/analysis-node-details";
import { useComponentStore } from "@/event-bus/stores/components";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import { useI18n } from "@/hooks/useI18n";
import { formatRelativeTime, formatRunDuration } from "@/utils/time";
import { http } from "@/api/client/http";
import AskAgentButton from "@/components/layout-sider/common/ask-agent-button";
import { invoke } from "@/core/ui-system/invokeV2";

const { Text } = Typography;

export interface AnalysisNodePageProps {
	script_id?: string;
	analysis_id?: string | number;
	page_size?: number | string;
	title?: string;
	onOk?: (node: AnalysisNodeItem) => void;
	onCancel?: () => void;
	close?: () => void;
	/** 删除顶部的脚本筛选 tag 时回调，由父组件清空筛选。 */
	onClearScriptFilter?: () => void;
}

const normalizeText = (value?: string) => {
	const trimmed = value?.trim();
	return trimmed ? trimmed : undefined;
};

const normalizePageSize = (value?: number | string) => {
	if (typeof value === "number" && Number.isFinite(value) && value > 0) {
		return Math.floor(value);
	}

	if (typeof value === "string") {
		const parsed = Number.parseInt(value, 10);
		if (Number.isFinite(parsed) && parsed > 0) {
			return parsed;
		}
	}

	return 10;
};

const statusColor = (status?: string) => {
	const v = String(status ?? "").toLowerCase();
	if (v === "done" || v === "finished") return "success";
	if (v === "running" || v === "submitted") return "processing";
	if (v === "failed") return "error";
	if (v === "skipped" || v === "stopped") return "default";
	return "default";
};

/** 从 Content-Disposition 中解析下载文件名（兼容 filename* 与 filename）。 */
const parseContentDispositionFilename = (disposition?: string): string | undefined => {
	if (!disposition) return undefined;
	const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
	if (utf8Match?.[1]) {
		try {
			return decodeURIComponent(utf8Match[1]);
		} catch {
			// ignore malformed encoding and fall back to plain filename
		}
	}
	const plainMatch = /filename="?([^";]+)"?/i.exec(disposition);
	return plainMatch?.[1];
};


/** 事件驱动刷新的合并窗口：短时间内连续收到多个节点事件只请求一次。 */
const EVENT_REFRESH_DEBOUNCE_MS = 300;


const AnalysisNodePage = ({
	script_id,
	analysis_id,
	page_size,
	title,
	onOk,
	onCancel,
	close,
	onClearScriptFilter,
}: AnalysisNodePageProps) => {
	const [selectedId, setSelectedID] = useState<string>();
	// 跨页多选：运行目标保存在组件状态里，翻页后仍然保留（data 只包含当前页数据）。
	const [selectedRunIds, setSelectedRunIds] = useState<string[]>([]);
	const [runningSelected, setRunningSelected] = useState(false);
	const [exportingZip, setExportingZip] = useState(false);
	// 搜索输入框内容（未提交）与已提交到后端的 keyword 分开，回车/点击搜索才请求。
	const [keywordInput, setKeywordInput] = useState("");
	// 事件触发的静默刷新：进行中时不展示表格 loading / 刷新按钮转圈。
	const [silentRefreshing, setSilentRefreshing] = useState(false);
	const selectable = Boolean(onOk || onCancel);
	// 导出目标：多选模式下取勾选的节点；弹窗单选模式下取当前选中的节点。
	const exportNodeIds = selectable ? (selectedId ? [selectedId] : []) : selectedRunIds;
	const { setAnalysisNodeId, analysisNodeId } = useStoreRender()
	const message = useGlobalMessage()
	const { locale } = useI18n();

	// 当 analysisNodeId 有值时，同步选中对应的行
	useEffect(() => {
		if (analysisNodeId) {
			setSelectedID(analysisNodeId);
		}
	}, [analysisNodeId]);

	// const [nodeID,setNodeId] = useState<any>()
	const columns: ColumnsType<AnalysisNodeItem> = [
		{
			title: "Status",
			dataIndex: "status",
			key: "status",
			width: 80,
			render: (value: string) => <Tag color={statusColor(value)}>{value || "-"}</Tag>,
		},{
			title: "Node Name",
			dataIndex: "name",
			key: "name",
			width: 200,

			ellipsis: true,
			render: (value: string) => value || "-",
		},{
			title: "Run Time",
			dataIndex: "duration_seconds",
			key: "duration_seconds",
			width: 120,
			render: (_: unknown, record: AnalysisNodeItem) => formatRunDuration(record.duration_seconds),
		},{
			title: "Updated At",
			dataIndex: "updated_at",
			key: "updated_at",
			width: 200,
			render: (_: unknown, record: AnalysisNodeItem) => formatRelativeTime(record.updated_at, locale),
		},
		{
			title: "Analysis Node ID",
			dataIndex: "analysis_node_id",
			key: "analysis_node_id",
			width: 220,
			ellipsis: true,
			render: (value: string) => value || "-",
		},


		

		{
			title: "Created At",
			dataIndex: "created_at",
			key: "created_at",
			width: 210,
			render: (_: unknown, record: AnalysisNodeItem) => formatRelativeTime(record.created_at, locale),
		},
		 {
			title: "Script ID",
			dataIndex: "script_id",
			key: "script_id",
			width: 180,
			ellipsis: true,
			render: (value: string) => value || "-",
		}, {
			title: "Analysis ID",
			dataIndex: "analysis_id",
			key: "analysis_id",
			width: 200,
			ellipsis: true,
			render: (value: string) => value || "-",
		}, {
			title: "action",
			key: "action",
			fixed: "right",
			width: 230,
			render: (_: unknown, record) => (
				<Space size="small">
					{/* 把节点作为 @analysis_node:<id> 引用插进 Agent 输入框（Agent 侧用 get_analysis_node 解析）。 */}
					<AskAgentButton
						kind="analysis_node"
						id={record.id}
						label={record.name || record.analysis_node_id || `Node-${record.id}`}
					/>
					<Button type="link" size="small" onClick={() => {
						setAnalysisNodeId(record.id)
					}}>View</Button>
					<Button
						type="link"
						size="small"
						onClick={() =>
							invoke.nodeFingerprint.open(
								{ analysis_node_id: record.id, node_name: record.name },
								{
									title: `Fingerprint - ${record.name || record.analysis_node_id || record.id}`,
									width: 900,
									footer: null,
								}
							)
						}
					>
						Fingerprint
					</Button>
					<Popconfirm
						title="Delete analysis node"
						description="Are you sure you want to delete this analysis node?"
						onConfirm={() => handleDelete(record.id)}
						okText="Delete"
						cancelText="Cancel"
						okButtonProps={{ danger: true }}
					>
						<Button type="link" size="small" danger icon={<DeleteOutlined />} />
					</Popconfirm>
				</Space>
			)
		}
	];

	const {
		data,
		total,
		page,
		pageSize,
		setPage,
		setPageSize,
		setQuery,
		isLoading,
		isFetching,
		error,
		refetch,
	} = useAnalysisNodePageQuery(
		{},
		{
			enabled: true,
			initialPageSize: normalizePageSize(page_size),
			keepPreviousData: true,
			staleTime: 30_000,
			cacheTime: 5 * 60_000,
		}
	);

	// 事件驱动的是后台静默刷新，不把 isFetching 用作可见 loading。
	const showFetching = isFetching && !silentRefreshing;

	const handleDelete = async (id: string) => {
		try {
			await deleteAnalysisNodeApi(id);
			message.success("Analysis node deleted successfully");
			setSelectedRunIds((prev) => prev.filter((item) => item !== id));
			refetch();
		} catch {
			message.error("Failed to delete analysis node");
		}
	};

	const handleRunSelectedNodes = async () => {
		if (!script_id) {
			message.warning("No script_id available");
			return;
		}
		if (selectedRunIds.length === 0) {
			message.warning("Please select at least one analysis node to run");
			return;
		}
		setRunningSelected(true);
		try {
			const response = await http.post<{
				total?: number;
				submitted?: number;
				submitted_ids?: number[];
				errors?: string[];
			}>(`/script/${script_id}/run-analysis-nodes`, {
				// 跨页多选的结果一次性提交，后端只运行这些节点
				analysis_node_ids: selectedRunIds,
			});
			const submitted = response.data?.submitted ?? 0;
			const runErrors = response.data?.errors ?? [];
			if (submitted > 0) {
				message.success(`Submitted ${submitted} analysis node(s)`);
				setSelectedRunIds([]);
			}
			if (runErrors.length > 0) {
				const preview = runErrors.slice(0, 3).join("; ");
				message.warning(
					`${runErrors.length} node(s) were not submitted: ${preview}${runErrors.length > 3 ? "; ..." : ""}`
				);
			}
			refetch();
		} catch {
			message.error("Failed to run selected analysis nodes");
		} finally {
			setRunningSelected(false);
		}
	};

	const handleExportZip = async () => {
		if (exportNodeIds.length === 0) {
			message.warning("Please select at least one analysis node to export");
			return;
		}
		setExportingZip(true);
		try {
			const response = await exportAnalysisNodesZipApi(exportNodeIds);
			const blob =
				response.data instanceof Blob
					? response.data
					: new Blob([response.data as unknown as BlobPart], { type: "application/zip" });
			const disposition = (response.headers as unknown as Record<string, string | undefined>)?.[
				"content-disposition"
			];
			const filename =
				parseContentDispositionFilename(disposition) || `analysis-nodes-export-${Date.now()}.zip`;
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = filename;
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			URL.revokeObjectURL(url);
			message.success("Analysis nodes exported");
		} catch {
			// 错误提示已由 http 响应拦截器统一弹出
		} finally {
			setExportingZip(false);
		}
	};

	useEffect(() => {
		setQuery({
			script_id: normalizeText(script_id),
			analysis_id: normalizeText(
				analysis_id === undefined || analysis_id === null ? undefined : String(analysis_id)
			),
		});
	}, [script_id, analysis_id, setQuery]);

	// 提交关键字搜索：keyword 作为顶层参数发给后端（按节点名称 / 节点 ID / 脚本名模糊匹配）。
	const applyKeywordSearch = useCallback(
		(value?: string) => {
			const next = value ?? keywordInput;
			setKeywordInput(next);
			setQuery({ keyword: normalizeText(next) });
		},
		[keywordInput, setQuery]
	);

	const selectedItem = useMemo(() => data.find((item) => item.id === selectedId), [data, selectedId]);

	const selectColumns = useMemo<ColumnsType<AnalysisNodeItem>>(() => {
		if (!selectable) {
			return columns;
		}

		return [
			...columns,
			{
				title: "Action",
				key: "action",
				width: 120,
				fixed: "right",
				render: (_: unknown, record) => (
					<Button
						type={record.id === selectedId ? "primary" : "default"}
						size="small"
						onClick={() => setSelectedID(record.id)}
					>
						{record.id === selectedId ? "Selected" : "Select"}
					</Button>
				),
			},
		];
	}, [selectable, selectedId]);

	const handleConfirm = () => {
		if (!selectedItem || !onOk) {
			return;
		}
		onOk(selectedItem);
	};

	const handleCancel = () => {
		if (onCancel) {
			onCancel();
			return;
		}
		if (close) {
			close();
		}
	};
	const { register, unregister } = useComponentStore();

	// 事件回调通过 ref 读取最新数据和 refetch，避免闭包拿到挂载时的旧值。
	const pageDataRef = useRef<AnalysisNodeItem[]>(data);
	pageDataRef.current = data;
	const refetchRef = useRef(refetch);
	refetchRef.current = refetch;
	// 节点事件去抖计时器。
	const nodeRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	/** 只有事件里的节点出现在当前页（id 或 analysis_node_id 匹配）时才需要刷新。 */
	const isNodeOnCurrentPage = useCallback((nodeId?: string) => {
		const id = normalizeText(nodeId);
		if (!id) return false;
		return pageDataRef.current.some(
			(item) => String(item.id) === id || String(item.analysis_node_id) === id
		);
	}, []);

	/** 事件触发的列表刷新：合并窗口内的多次事件只执行一次，且不显示 loading。 */
	const scheduleNodeRefresh = useCallback(() => {
		if (nodeRefreshTimerRef.current) clearTimeout(nodeRefreshTimerRef.current);
		nodeRefreshTimerRef.current = setTimeout(async () => {
			nodeRefreshTimerRef.current = null;
			setSilentRefreshing(true);
			try {
				await refetchRef.current();
			} finally {
				setSilentRefreshing(false);
			}
		}, EVENT_REFRESH_DEBOUNCE_MS);
	}, []);

	const instanceNode = useMemo(() => {
		const handleNodeEvent = (method: string, args: any) => {
			console.log(`AnalysisNodePage ${method}`, args)
			// 非当前页的节点（含无法取到 id 的事件）不刷新，避免无意义的请求。
			if (!isNodeOnCurrentPage(args?.id)) return;
			scheduleNodeRefresh()
		}
		return {
			analysisStarted: (args: any) => handleNodeEvent("analysisStarted", args),
			analysisDone: (args: any) => handleNodeEvent("analysisDone", args),
		}
	}, [isNodeOnCurrentPage, scheduleNodeRefresh])

	useEffect(() => {
		register("analysis", "*", instanceNode);
		return () => {
			unregister("analysis", "*", instanceNode);
			if (nodeRefreshTimerRef.current) {
				clearTimeout(nodeRefreshTimerRef.current);
				nodeRefreshTimerRef.current = null;
			}
		};
	}, [register, unregister, instanceNode]);



	return (
		<>

			<Card
				size="small"
				variant="borderless"
				style={{ boxShadow: "none" }}
				title={
					<Flex align="center" gap={8} wrap="nowrap">
						<span style={{ whiteSpace: "nowrap", fontWeight: 500 }}>
							{title || "Analysis Node List"}
						</span>
						<Input.Search
							allowClear
							size="small"
							enterButton="Search"
							placeholder="Search by node name / node ID / script name"
							value={keywordInput}
							onChange={(event) => {
								const value = event.target.value;
								setKeywordInput(value);
								if (!value.trim()) {
									setQuery({ keyword: undefined });
								}
							}}
							onSearch={(value) => applyKeywordSearch(value)}
							style={{ width: 320 }}
						/>
					</Flex>
				}
				extra={
					<Space>
						<Text type="secondary">Total: {total}</Text>
						{selectedRunIds.length > 0 ? (
							<Text type="secondary">Selected: {selectedRunIds.length}</Text>
						) : null}
						{selectedRunIds.length > 0 ? (
							<Button type="link" size="small" onClick={() => setSelectedRunIds([])}>
								Clear
							</Button>
						) : null}

						<Button
							size="small"
							icon={<DownloadOutlined />}
							onClick={handleExportZip}
							loading={exportingZip}
							disabled={exportNodeIds.length === 0 || exportingZip}
							title={exportNodeIds.length === 0 ? "Select at least one analysis node to export" : undefined}
						>
							Export Zip{exportNodeIds.length > 0 ? ` (${exportNodeIds.length})` : ""}
						</Button>
						<Button
							size="small"
							icon={<PlayCircleOutlined />}
							onClick={handleRunSelectedNodes}
							loading={runningSelected}
							disabled={!script_id || runningSelected || selectedRunIds.length === 0}
							title={selectedRunIds.length === 0 ? "Select at least one analysis node to run" : undefined}
						>
							Run Selected{selectedRunIds.length > 0 ? ` (${selectedRunIds.length})` : ""}
						</Button>
						<Button
							size="small"
							icon={<ReloadOutlined />}
							onClick={() => refetch()}
							loading={showFetching}
						>
							
						</Button>
					</Space>
				}
			>

				{error ? (
					<Alert type="error" showIcon message="Failed to load analysis nodes" style={{ marginBottom: 12 }} />
				) : null}

				{onClearScriptFilter && script_id ? (
					<div style={{ marginBottom: 8 }}>
						<Tag
							color="blue"
							closable
							onClose={(event) => {
								event.preventDefault();
								onClearScriptFilter?.();
							}}
						>
							Script: {script_id}
						</Tag>
					</div>
				) : null}

				<Table<AnalysisNodeItem>
					rowKey="id"
					columns={selectColumns}
					dataSource={data}
					loading={isLoading || showFetching}
					size="small"
					scroll={{ x: 1560 }}
					locale={{ emptyText: error ? "Failed to load analysis nodes" : "No analysis nodes" }}
					rowClassName={(record) =>
						record.id === analysisNodeId ? "analysis-node-row-selected" : ""
					}
					rowSelection={
						selectable
							? {
								type: "radio",
								selectedRowKeys: selectedId ? [selectedId] : [],
								onChange: (selectedRowKeys) => {
									setSelectedID(String(selectedRowKeys[0] || ""));
								},
							}
							: {
								// 多选运行：受控 + preserveSelectedRowKeys，翻页后选择不丢失
								selectedRowKeys: selectedRunIds,
								preserveSelectedRowKeys: true,
								onChange: (selectedRowKeys) => {
									setSelectedRunIds(selectedRowKeys.map(String));
								},
							}
					}
					onRow={
						selectable
							? (record) => ({
								onClick: () => setSelectedID(record.id),
							})
							: undefined
					}
					pagination={{
						current: page,
						pageSize,
						total,
						showSizeChanger: true,
						pageSizeOptions: [20, 50, 100, 200, 500, 1000],
						onChange: (nextPage, nextPageSize) => {
							if (nextPageSize !== pageSize) {
								setPageSize(nextPageSize);
							}
							setPage(nextPage);
						},
						showTotal: (value) => `Total ${value} items`,
					}}
				/>

				{selectable && (
					<Flex justify="end" gap={8} style={{ marginTop: 12 }}>
						<Button size="small" onClick={handleCancel}>
							Cancel
						</Button>
						<Button size="small" type="primary" disabled={!selectedItem} onClick={handleConfirm}>
							Confirm
						</Button>
					</Flex>
				)}


			</Card>
			<div style={{ marginTop: "1rem" }}>
				{analysisNodeId && <AnalysisNodeDetails analysis_node_id={analysisNodeId}></AnalysisNodeDetails>}

			</div>

		</>
	);
};

export default AnalysisNodePage;

