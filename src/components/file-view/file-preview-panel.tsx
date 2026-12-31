import { FC, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Empty, Flex, Skeleton, Space, Table, Tag, Tooltip, Tree, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { TreeDataNode } from "antd";
import {
	FileOutlined,
	FileTextOutlined,
	FolderOutlined,
	ReloadOutlined,
} from "@ant-design/icons";
import {
	previewFileByFileIDApi,
	previewFileRawByFileIDApi,
	type FilePreviewResponse,
	type FilePreviewTreeNode,
	type PreviewFileInfo,
} from "@/api/sheet";
import { parseDelimitedText } from "./parse-delimited";
import "./styles.css";

/** 文本内容在前端渲染的上限，避免超大文件把页面卡死。 */
const TEXT_RENDER_LIMIT = 1_000_000;

/** 目录树节点数超过该值时默认只展开一级，避免一次性渲染太多行。 */
const TREE_EXPAND_ALL_LIMIT = 200;

const formatBytes = (size?: number): string => {
	if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
		return "";
	}
	const units = ["B", "KB", "MB", "GB", "TB"];
	let value = size;
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < units.length - 1) {
		value /= 1024;
		unitIndex += 1;
	}
	return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const extractErrorMessage = (error: any, fallback = "Failed to load file preview"): string => {
	const data = error?.response?.data;
	const candidates = [data?.error?.message, data?.message, data?.detail, error?.message];
	for (const candidate of candidates) {
		if (typeof candidate === "string" && candidate.trim()) {
			return candidate;
		}
	}
	return fallback;
};

type TableRow = { key: number; cells: string[] };

export interface FilePreviewPanelProps {
	/** go_file 主键 id。 */
	fileId?: string;
	/** 预览加载后回传文件元信息（供页面侧栏展示）。 */
	onFileLoaded?: (file: PreviewFileInfo | undefined) => void;
	/** 标题栏右侧额外操作。 */
	extra?: ReactNode;
	/**
	 * 是否渲染内置标题栏（默认 true）。
	 * 路由页把标题栏交给统一的 `PanelLayout`，保证与其它页面头部高度一致，
	 * 避免自绘工具栏比 `--sharp-head-height` 高出一截；此时传 false 只渲染内容区。
	 */
	showHeader?: boolean;
	/** 外部刷新信号：值变化时重新拉取预览（配合页面标题栏的刷新按钮）。 */
	reloadKey?: number;
	/** 预览加载状态变化回调（供外部刷新按钮显示 loading）。 */
	onLoadingChange?: (loading: boolean) => void;
	/** 预览数据变化回调（供外部标题栏展示格式 / 截断标记）。 */
	onPreviewLoaded?: (preview: FilePreviewResponse | null) => void;
}

/**
 * 文件预览面板：拉取后端预览内容并自行渲染。
 *
 * 后端不再返回表格模型：表格类文件返回分隔文本（xlsx 由后端转 TSV），
 * 这里解析后交给 antd Table 展示；文本类文件直接显示原始文本；二进制格式
 * 只展示「无法预览」提示；图片（png/jpg/...）与 PDF 再从 `/file/preview/raw`
 * 拉原始字节流，分别交给 `<img>` 与内嵌 PDF 阅读器渲染。组件同时被路由页与
 * 会话页右侧标签复用。
 */
const FilePreviewPanel: FC<FilePreviewPanelProps> = ({
	fileId,
	onFileLoaded,
	extra,
	showHeader = true,
	reloadKey,
	onLoadingChange,
	onPreviewLoaded,
}) => {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [preview, setPreview] = useState<FilePreviewResponse | null>(null);
	const [reloadToken, setReloadToken] = useState(0);
	// 图片 / PDF 的原始字节流：objectURL 与加载 / 错误状态（JSON 预览只返回 kind + mime）。
	const [mediaUrl, setMediaUrl] = useState<string | null>(null);
	const [mediaLoading, setMediaLoading] = useState(false);
	const [mediaError, setMediaError] = useState<string | null>(null);
	// 浏览器无法解码的图片（如 tiff）在 <img> onError 时退化成提示。
	const [mediaRenderError, setMediaRenderError] = useState(false);

	// 用 ref 持有回调，避免调用方传入内联函数时触发重复请求。
	const onFileLoadedRef = useRef(onFileLoaded);
	useEffect(() => {
		onFileLoadedRef.current = onFileLoaded;
	}, [onFileLoaded]);

	const onLoadingChangeRef = useRef(onLoadingChange);
	useEffect(() => {
		onLoadingChangeRef.current = onLoadingChange;
	}, [onLoadingChange]);

	const onPreviewLoadedRef = useRef(onPreviewLoaded);
	useEffect(() => {
		onPreviewLoadedRef.current = onPreviewLoaded;
	}, [onPreviewLoaded]);

	// 把加载状态与预览结果同步给外部（标题栏放在页面侧时使用）。
	useEffect(() => {
		onLoadingChangeRef.current?.(loading || mediaLoading);
	}, [loading, mediaLoading]);

	useEffect(() => {
		onPreviewLoadedRef.current?.(preview);
	}, [preview]);

	const resolvedFileId = String(fileId ?? "").trim();

	useEffect(() => {
		if (!resolvedFileId) {
			setPreview(null);
			setError(null);
			onFileLoadedRef.current?.(undefined);
			return;
		}

		let cancelled = false;
		setLoading(true);
		setError(null);

		previewFileByFileIDApi({ id: resolvedFileId })
			.then((response) => {
				if (cancelled) return;
				setPreview(response.data);
				onFileLoadedRef.current?.(response.data.file);
			})
			.catch((err) => {
				if (cancelled) return;
				setPreview(null);
				setError(extractErrorMessage(err));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [resolvedFileId, reloadToken, reloadKey]);

	const reload = useCallback(() => setReloadToken((token) => token + 1), []);

	const isMediaPreview = preview?.kind === "image" || preview?.kind === "pdf";
	const mediaMime = preview?.mime;

	// 图片 / PDF：JSON 预览拿到 kind 后再拉一次原始字节流，转成 objectURL 交给 <img> / <iframe>。
	// 卸载或切换文件时 revoke，避免 objectURL 泄漏。
	useEffect(() => {
		setMediaRenderError(false);

		if (!isMediaPreview || !resolvedFileId) {
			setMediaUrl(null);
			setMediaError(null);
			setMediaLoading(false);
			return;
		}

		let cancelled = false;
		let objectUrl: string | null = null;
		setMediaUrl(null);
		setMediaError(null);
		setMediaLoading(true);

		previewFileRawByFileIDApi({ id: resolvedFileId })
			.then((response) => {
				if (cancelled) return;
				const blob =
					response.data instanceof Blob
						? response.data
						: new Blob([response.data as unknown as BlobPart], { type: mediaMime });
				objectUrl = URL.createObjectURL(blob);
				setMediaUrl(objectUrl);
			})
			.catch((err) => {
				if (cancelled) return;
				setMediaUrl(null);
				// http 响应拦截器已把错误体归一化成对象，直接复用统一提取。
				setMediaError(extractErrorMessage(err, "Failed to load file"));
			})
			.finally(() => {
				if (!cancelled) setMediaLoading(false);
			});

		return () => {
			cancelled = true;
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [isMediaPreview, resolvedFileId, mediaMime, reloadToken, reloadKey]);

	const table = useMemo(() => {
		if (preview?.kind !== "table") {
			return null;
		}
		const rows = parseDelimitedText(preview.content ?? "", preview.delimiter ?? ",");
		if (rows.length === 0) {
			return { columns: [] as ColumnsType<TableRow>, data: [] as TableRow[] };
		}

		const header = rows[0];
		const body = rows.slice(1);
		const columnCount = Math.max(header.length, ...body.map((row) => row.length), 1);

		const columns: ColumnsType<TableRow> = Array.from({ length: columnCount }, (_, columnIndex) => ({
			key: `col-${columnIndex}`,
			title: header[columnIndex] || `Column ${columnIndex + 1}`,
			dataIndex: columnIndex,
			ellipsis: true,
			render: (_: unknown, record: TableRow) => record.cells[columnIndex] ?? "",
		}));

		const data: TableRow[] = body.map((cells, rowIndex) => ({ key: rowIndex, cells }));
		return { columns, data };
	}, [preview]);

	const textContent = preview?.kind === "text" ? preview.content ?? "" : "";
	const textTooLarge = textContent.length > TEXT_RENDER_LIMIT;
	const displayText = textTooLarge ? textContent.slice(0, TEXT_RENDER_LIMIT) : textContent;

	// 目录预览：把后端返回的目录树转换成 antd Tree 的节点。
	// 顶层目录默认展开；节点不多时全量展开，避免大目录一次性渲染过多行。
	const fileTree = useMemo(() => {
		if (preview?.kind !== "tree") {
			return { nodes: [] as TreeDataNode[], expandedKeys: [] as string[], count: 0 };
		}

		let count = 0;
		const topDirKeys: string[] = [];
		const allDirKeys: string[] = [];

		const toNodes = (nodes: FilePreviewTreeNode[], depth: number): TreeDataNode[] =>
			nodes.map((node) => {
				count += 1;
				const key = node.path || node.name;
				if (node.is_dir) {
					allDirKeys.push(key);
					if (depth === 0) {
						topDirKeys.push(key);
					}
				}

				const sizeText = node.is_dir ? "" : formatBytes(node.size);
				return {
					key,
					isLeaf: !node.is_dir,
					icon: node.is_dir ? <FolderOutlined /> : <FileOutlined />,
					title: (
						<Space size={6}>
							<span style={{ wordBreak: "break-all" }}>{node.name}</span>
							{sizeText ? (
								<Typography.Text type="secondary" style={{ fontSize: 12 }}>
									{sizeText}
								</Typography.Text>
							) : null}
							{node.truncated ? (
								<Tag color="orange" style={{ marginInlineEnd: 0 }}>
									未展开
								</Tag>
							) : null}
						</Space>
					),
					children: node.children?.length ? toNodes(node.children, depth + 1) : undefined,
				};
			});

		const nodes = toNodes(preview.tree ?? [], 0);
		return {
			nodes,
			expandedKeys: count <= TREE_EXPAND_ALL_LIMIT ? allDirKeys : topDirKeys,
			count,
		};
	}, [preview]);

	const fileName = preview?.file?.file_name || resolvedFileId || "File";

	const renderContent = () => {
		if (!resolvedFileId) {
			return (
				<div className="file-preview-empty">
					<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Missing file id" />
				</div>
			);
		}
		if (loading) {
			return <Skeleton active paragraph={{ rows: 8 }} />;
		}
		if (error) {
			return (
				<Alert
					type="error"
					showIcon
					message="Failed to load file preview"
					description={error}
					action={
						<Button size="small" onClick={reload}>
							Retry
						</Button>
					}
				/>
			);
		}
		if (!preview) {
			return null;
		}
		if (preview.kind === "image" || preview.kind === "pdf") {
			if (mediaLoading) {
				return <Skeleton active paragraph={{ rows: 6 }} />;
			}
			if (mediaError) {
				return (
					<Alert
						type="error"
						showIcon
						message="Failed to load file"
						description={mediaError}
						action={
							<Button size="small" onClick={reload}>
								Retry
							</Button>
						}
					/>
				);
			}
			if (!mediaUrl) {
				return null;
			}
			if (preview.kind === "pdf") {
				// 交给浏览器内置 PDF 阅读器（Chrome / Edge / Firefox 均支持 blob URL）。
				return <iframe className="file-preview-pdf" title={fileName} src={mediaUrl} />;
			}
			if (mediaRenderError) {
				return (
					<Alert
						type="warning"
						showIcon
						message="无法在浏览器中显示该图片"
						description={`格式：${preview.format || preview.mime || "unknown"}，可下载后在本地查看。`}
					/>
				);
			}
			return (
				<div className="file-preview-image">
					<img src={mediaUrl} alt={fileName} onError={() => setMediaRenderError(true)} />
				</div>
			);
		}
		if (preview.kind === "binary") {
			return (
				<Alert
					type="info"
					showIcon
					message="无法在线预览"
					description={preview.message || "该文件为二进制格式，暂不支持在线预览"}
				/>
			);
		}
		if (preview.kind === "tree") {
			if (fileTree.nodes.length === 0) {
				return (
					<div className="file-preview-empty">
						<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="空目录" />
					</div>
				);
			}
			return (
				<Tree
					// 切换目录时重建，让 defaultExpandedKeys 按新树生效。
					key={preview.file_path || resolvedFileId}
					className="file-preview-tree"
					showIcon
					showLine
					selectable={false}
					blockNode
					treeData={fileTree.nodes}
					defaultExpandedKeys={fileTree.expandedKeys}
				/>
			);
		}
		if (preview.kind === "table") {
			if (!table || table.columns.length === 0) {
				return (
					<div className="file-preview-empty">
						<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Empty table" />
					</div>
				);
			}
			return (
				<Table<TableRow>
					className="file-preview-table"
					size="small"
					bordered
					sticky
					rowKey="key"
					columns={table.columns}
					dataSource={table.data}
					pagination={{ pageSize: 100, size: "small", showSizeChanger: false }}
					scroll={{ x: "max-content" }}
				/>
			);
		}
		return (
			<pre className="file-preview-text">
				{displayText}
				{textTooLarge ? "\n…" : ""}
			</pre>
		);
	};

	const truncated = preview?.truncated || textTooLarge;
	// PDF 预览占满整个内容区（去掉 body 的 padding，交给内置阅读器自己滚动）。
	const isPdfPreview = preview?.kind === "pdf";

	return (
		<div className={`file-preview-panel${showHeader ? "" : " is-headerless"}`}>
			{showHeader ? (
				<div className="file-preview-panel-toolbar">
					<Flex align="center" justify="space-between" gap={8}>
						<Space size={8} align="center" style={{ minWidth: 0 }}>
							<FileTextOutlined />
							<Typography.Text strong ellipsis style={{ maxWidth: 480 }}>
								{fileName}
							</Typography.Text>
							{preview?.format ? <Tag color="cyan">{preview.format}</Tag> : null}
							{truncated ? <Tag color="orange">truncated</Tag> : null}
						</Space>
						<Space size={8}>
							{extra}
							<Tooltip title="Reload">
								<Button
									size="small"
									icon={<ReloadOutlined />}
									loading={loading || mediaLoading}
									onClick={reload}
								/>
							</Tooltip>
						</Space>
					</Flex>
				</div>
			) : null}
			<div className={`file-preview-panel-body${isPdfPreview ? " is-pdf" : ""}`}>
				{/* 提示文本放进滚动区，避免它把标题栏高度撑得不固定。 */}
				{/* 图片 / PDF 的 message 是给纯文本消费方（Agent get_file）的说明，UI 上不重复提示。 */}
				{preview?.message && preview.kind !== "binary" && preview.kind !== "image" && preview.kind !== "pdf" ? (
					<Alert className="file-preview-note" type="info" showIcon message={preview.message} />
				) : null}
				{renderContent()}
			</div>
		</div>
	);
};

export default FilePreviewPanel;
