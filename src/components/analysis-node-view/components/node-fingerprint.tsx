import { Alert, Button, Flex, Skeleton, Space, Tag, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { FC, useCallback, useEffect, useState } from "react";
import {
	getAnalysisNodeFingerprintApi,
	setAnalysisNodeCacheApi,
	type AnalysisNodeFingerprintResponse,
} from "@/api/analysis";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";

export interface NodeFingerprintProps {
	/** Analysis node DB primary key (AnalysisNode.id). */
	analysis_node_id?: string;
	node_name?: string;
	close?: () => void;
}

interface HashCompareProps {
	title: string;
	dbValue: string;
	computedValue: string;
	changed: boolean;
}

const HashCompare: FC<HashCompareProps> = ({ title, dbValue, computedValue, changed }) => (
	<Flex vertical gap={8}>
		<Flex align="center" gap={8}>
			<Typography.Text strong>{title}</Typography.Text>
			<Tag color={changed ? "warning" : "success"}>{changed ? "changed" : "same"}</Tag>
		</Flex>
		<Flex vertical gap={4}>
			<Typography.Text type="secondary">
				Database: <Typography.Text code copyable={dbValue ? { text: dbValue } : false}>{dbValue || "-"}</Typography.Text>
			</Typography.Text>
			<Typography.Text type="secondary">
				Computed: <Typography.Text code copyable={computedValue ? { text: computedValue } : false}>{computedValue || "-"}</Typography.Text>
			</Typography.Text>
		</Flex>
	</Flex>
);

const NodeFingerprint: FC<NodeFingerprintProps> = ({ analysis_node_id, node_name, close }) => {
	const message = useGlobalMessage();
	const [data, setData] = useState<AnalysisNodeFingerprintResponse>();
	const [loading, setLoading] = useState(false);
	const [cacheLoading, setCacheLoading] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		if (!analysis_node_id) {
			setError("analysis_node_id is required");
			return;
		}
		setLoading(true);
		setError("");
		try {
			const resp = await getAnalysisNodeFingerprintApi(analysis_node_id);
			setData(resp.data);
		} catch (err: any) {
			setData(undefined);
			setError(err?.message || "Failed to load node fingerprint");
		} finally {
			setLoading(false);
		}
	}, [analysis_node_id]);

	useEffect(() => {
		void load();
	}, [load]);

	const changed = Boolean(data && (data.script_changed || data.params_changed || data.io_schema_changed));

	const handleToggleCache = useCallback(async () => {
		if (!analysis_node_id) {
			return;
		}
		// 指纹不一致时把当前计算结果写入数据库（缓存生效）；一致时清空摘要（缓存失效）。
		const cache = changed;
		setCacheLoading(true);
		try {
			await setAnalysisNodeCacheApi(analysis_node_id, cache);
			message.success(cache ? "Node cache updated" : "Node cache invalidated");
			await load();
		} catch (err: any) {
			message.error(err?.message || "Failed to update node cache");
		} finally {
			setCacheLoading(false);
		}
	}, [analysis_node_id, changed, load, message]);

	return (
		<Flex vertical gap={12}>
			<Flex justify="space-between" align="center" gap={12} wrap>
				<Typography.Text strong>{node_name || `Node ${analysis_node_id || ""}`}</Typography.Text>
				<Space>
					<Button
						size="small"
						type={changed ? "primary" : "default"}
						danger={!changed}
						loading={cacheLoading}
						disabled={!analysis_node_id || !data}
						onClick={() => void handleToggleCache()}
					>
						{changed ? "Cache Node" : "Invalidate Cache"}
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

			{loading && <Skeleton active paragraph={{ rows: 6 }} />}
			{error && <Alert type="error" showIcon message={error} />}

			{!loading && data && (
				<>
					<Alert
						type={changed ? "warning" : "success"}
						showIcon
						message={changed ? "Fingerprint differs from the database" : "Fingerprint matches the database"}
					/>
					<HashCompare
						title="Script MD5"
						dbValue={data.db_script_md5}
						computedValue={data.computed_script_md5}
						changed={data.script_changed}
					/>
					<HashCompare
						title="Params MD5"
						dbValue={data.db_params_md5}
						computedValue={data.computed_params_md5}
						changed={data.params_changed}
					/>
					<HashCompare
						title="IO Schema MD5"
						dbValue={data.db_io_schema_md5}
						computedValue={data.computed_io_schema_md5}
						changed={data.io_schema_changed}
					/>
				</>
			)}
		</Flex>
	);
};

export default NodeFingerprint;
