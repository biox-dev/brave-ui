import { Alert, Button, Flex, Skeleton, Space, Table, Tag, Tooltip, Typography } from "antd";
import { ReloadOutlined, ThunderboltOutlined } from "@ant-design/icons";
import { FC, useCallback, useEffect, useState } from "react";
import {
	listAnalysisNodesFingerprintApi,
	setAnalysisNodesCacheApi,
	type AnalysisNodeFingerprintListItem,
	type AnalysisNodesFingerprintResponse,
} from "@/api/analysis";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";

export interface AnalysisCacheStatusProps {
	/** Analysis workflow DB primary key (AnalysisWorkflow.id). */
	analysis_id?: string;
	close?: () => void;
}

const FingerprintCell: FC<{
	item: AnalysisNodeFingerprintListItem;
	title: string;
	dbValue: string;
	computedValue: string;
	changed: boolean;
}> = ({ item, title, dbValue, computedValue, changed }) => {
	if (item.error) {
		return <Tag color="error">error</Tag>;
	}
	const tooltip = (
		<div>
			<div>{title}</div>
			<div>Database: {dbValue || "-"}</div>
			<div>Computed: {computedValue || "-"}</div>
		</div>
	);
	return (
		<Tooltip title={tooltip}>
			<Tag color={changed ? "warning" : "success"}>{changed ? "changed" : "cached"}</Tag>
		</Tooltip>
	);
};

const AnalysisCacheStatus: FC<AnalysisCacheStatusProps> = ({ analysis_id, close }) => {
	const message = useGlobalMessage();
	const [data, setData] = useState<AnalysisNodesFingerprintResponse>();
	const [loading, setLoading] = useState(false);
	const [cachingAll, setCachingAll] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		if (!analysis_id) {
			setError("analysis_id is required");
			return;
		}
		setLoading(true);
		setError("");
		try {
			const resp = await listAnalysisNodesFingerprintApi(analysis_id);
			setData(resp.data);
		} catch (err: any) {
			setData(undefined);
			setError(err?.message || "Failed to load analysis node cache status");
		} finally {
			setLoading(false);
		}
	}, [analysis_id]);

	useEffect(() => {
		void load();
	}, [load]);

	const handleCacheAllNodes = useCallback(async () => {
		if (!analysis_id) {
			return;
		}
		setCachingAll(true);
		try {
			const resp = await setAnalysisNodesCacheApi(analysis_id, true);
			message.success(`Updated cache for ${resp.data.updated} node(s)`);
			await load();
		} catch (err: any) {
			message.error(err?.message || "Failed to update analysis node cache");
		} finally {
			setCachingAll(false);
		}
	}, [analysis_id, load, message]);

	const columns = [
		{
			title: "Node",
			key: "node",
			width: 240,
			render: (_: unknown, record: AnalysisNodeFingerprintListItem) => {
				const label = record.name || record.node_id || record.analysis_node_id;
				return (
					// CSS 省略 + 原生 title：避免 antd ellipsis 测量在 React 19 下的无限循环崩溃（antd#53869）。
					<Typography.Text
						strong
						title={label}
						style={{
							display: "block",
							maxWidth: "100%",
							whiteSpace: "nowrap",
							overflow: "hidden",
							textOverflow: "ellipsis",
						}}
					>
						{label}
					</Typography.Text>
				);
			},
		},
		{
			title: "Status",
			dataIndex: "status",
			key: "status",
			width: 110,
			render: (value: string) => value || "-",
		},
		{
			title: "Script",
			dataIndex: "script_changed",
			key: "script_changed",
			width: 110,
			render: (_: unknown, record: AnalysisNodeFingerprintListItem) => (
				<FingerprintCell
					item={record}
					title="Script MD5"
					dbValue={record.db_script_md5}
					computedValue={record.computed_script_md5}
					changed={record.script_changed}
				/>
			),
		},
		{
			title: "Params",
			dataIndex: "params_changed",
			key: "params_changed",
			width: 110,
			render: (_: unknown, record: AnalysisNodeFingerprintListItem) => (
				<FingerprintCell
					item={record}
					title="Params MD5"
					dbValue={record.db_params_md5}
					computedValue={record.computed_params_md5}
					changed={record.params_changed}
				/>
			),
		},
		{
			title: "IO Schema",
			dataIndex: "io_schema_changed",
			key: "io_schema_changed",
			width: 110,
			render: (_: unknown, record: AnalysisNodeFingerprintListItem) => (
				<FingerprintCell
					item={record}
					title="IO Schema MD5"
					dbValue={record.db_io_schema_md5}
					computedValue={record.computed_io_schema_md5}
					changed={record.io_schema_changed}
				/>
			),
		},
		{
			title: "Error",
			dataIndex: "error",
			key: "error",
			render: (value?: string) =>
				value ? (
					<Typography.Text type="danger" style={{ fontSize: 12 }}>
						{value}
					</Typography.Text>
				) : (
					"-"
				),
		},
	];

	return (
		<Flex vertical gap={12}>
			<Flex justify="space-between" align="center" gap={12} wrap>
				<Typography.Text strong>
					Node Cache Status{typeof data?.total === "number" ? ` (${data.total})` : ""}
				</Typography.Text>
				<Space>
					<Button
						size="small"
						type="primary"
						icon={<ThunderboltOutlined />}
						loading={cachingAll}
						disabled={!analysis_id}
						onClick={() => void handleCacheAllNodes()}
					>
						Cache All Nodes
					</Button>
					<Button size="small" icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>
						Reload
					</Button>
					{close && (
						<Button size="small" onClick={close}>
							Close
						</Button>
					)}
				</Space>
			</Flex>

			<Alert
				type="info"
				showIcon
				message="cached = database fingerprint matches current artifacts; changed = fingerprint differs (cache will be invalidated). Hover a tag to see the md5 values."
			/>

			{error && <Alert type="error" showIcon message={error} />}
			{loading && !data && <Skeleton active paragraph={{ rows: 8 }} />}

			<Table<AnalysisNodeFingerprintListItem>
				rowKey="analysis_node_id"
				size="small"
				loading={loading && !data}
				dataSource={data?.list ?? []}
				columns={columns}
				pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (value) => `Total ${value} nodes` }}
				scroll={{ x: 900, y: 520 }}
			/>
		</Flex>
	);
};

export default AnalysisCacheStatus;
