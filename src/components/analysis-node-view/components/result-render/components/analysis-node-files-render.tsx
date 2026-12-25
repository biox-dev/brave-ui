import { Button, Empty, Skeleton, Table, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { FC, useCallback, useEffect, useState } from "react";
import { FileOutlined, PlusOutlined, RedoOutlined, TableOutlined } from "@ant-design/icons";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import AskAgentButton from "@/components/layout-sider/common/ask-agent-button";
import SiderPanelLayout from "@/components/layout-sider/common/sider-panel-layout";
import { invoke } from "@/core/ui-system/invokeV2";
import { addFileToDatasetApi, listFileByAnalysisNodeApi } from "@/api/data";

type AnalysisNodeFileRow = {
    id?: string | number;
    file_id?: string;
    file_name?: string;
    filename?: string;
    filepath?: string;
    path?: string;
    url?: string;
    file_key?: string;
    role?: string;
};

const resolveFilePath = (item: AnalysisNodeFileRow) => item.filepath || item.path || item.url || "";

const resolveFileName = (item: AnalysisNodeFileRow) => {
    const filePath = resolveFilePath(item);
    return item.file_name || item.filename || filePath.split("/").pop() || "File";
};

/**
 * AnalysisNodeFilesRender renders the files owned by one analysis node
 * (go_file.analysis_node_id), using the same compact panel style as
 * AnalysisNodeAppSessionRender (SiderPanelLayout + project-report rows).
 *
 * The panel starts collapsed and only requests the file list when expanded
 * (lazy load); the refresh button reloads on demand.
 */
export const AnalysisNodeFilesRender: FC<{
    analysis_node_id?: string;
    name?: string;
}> = ({ analysis_node_id, name = "Files" }) => {
    const message = useGlobalMessage();
    const [files, setFiles] = useState<AnalysisNodeFileRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [collapsed, setCollapsed] = useState(true);

    const loadFiles = useCallback(async () => {
        if (!analysis_node_id) {
            setFiles([]);
            setLoaded(false);
            return;
        }
        setLoading(true);
        try {
            const response = await listFileByAnalysisNodeApi(analysis_node_id);
            setFiles(Array.isArray(response.data) ? response.data : []);
            setLoaded(true);
        } catch (error) {
            console.log("Failed to load analysis node files", error);
        } finally {
            setLoading(false);
        }
    }, [analysis_node_id]);

    // 切换节点：清空旧数据并重新收起，避免展示上一个节点的文件。
    useEffect(() => {
        setFiles([]);
        setLoaded(false);
        setCollapsed(true);
    }, [analysis_node_id]);

    // 只有展开请求：首次展开才加载，收起状态下不发请求。
    useEffect(() => {
        if (!collapsed && !loaded && !loading) {
            void loadFiles();
        }
    }, [collapsed, loaded, loading, loadFiles]);

    if (!analysis_node_id) {
        return null;
    }

    const handleOpenSheet = (item: AnalysisNodeFileRow) => {
        const sheetFileId = String(item.file_id ?? item.id ?? "").trim();
        if (!sheetFileId) {
            message.error("Invalid file id");
            return;
        }
        invoke.filePreview.open(
            { file_id: sheetFileId },
            { width: "90%", title: `File: ${resolveFileName(item)}`, footer: null }
        );
    };

    const handleAddToDataset = async (item: AnalysisNodeFileRow) => {
        const filePath = resolveFilePath(item);
        const fileName = resolveFileName(item);
        if (!filePath) {
            message.error("Invalid file path");
            return;
        }
        try {
            const dataset = await invoke.datasetProjectPage.openDrawerAsync({}, {
                width: 600,
                title: "Select Dataset",
            });
            const result = await invoke.selectFileRole.openDrawerAsync(
                { defaultFileName: fileName, path: filePath },
                {
                    width: 450,
                    title: analysis_node_id
                        ? `Add File to Dataset (${analysis_node_id})`
                        : "Add File to Dataset",
                }
            );
            const params = {
                dataset_id: dataset.id,
                analysis_node_id,
                path: result.path,
                source: "analysis",
                role: result.role,
                file_name: result.file_name || undefined,
                is_copy: result.is_copy,
            };
            await addFileToDatasetApi(params);
            message.success("File added to analysis results");
        } catch (error) {
            console.log("Dataset selection cancelled or failed", error);
        }
    };

    const columns: ColumnsType<AnalysisNodeFileRow> = [
        {
            title: "File",
            dataIndex: "file_name",
            ellipsis: { showTitle: false },
            render: (_, record) => {
                const fileName = resolveFileName(record);
                const filePath = resolveFilePath(record);
                const role = record?.file_key || record?.role;
                const meta = [role, filePath].filter(Boolean).join(" · ");
                return (
                    <div className="project-report-item">
                        <FileOutlined className="project-report-item-icon" />
                        <div className="project-report-item-text">
                            <Tooltip placement="topLeft" title={fileName}>
                                <span className="project-report-item-title">{fileName}</span>
                            </Tooltip>
                            {meta && (
                                <span className="project-report-item-meta" title={filePath}>
                                    {meta}
                                </span>
                            )}
                        </div>
                    </div>
                );
            },
        },
        {
            title: "Actions",
            key: "actions",
            width: 104,
            align: "right",
            render: (_, record) => (
                <span className="project-report-item-actions" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Open Sheet">
                        <Button
                            type="text"
                            size="small"
                            icon={<TableOutlined />}
                            onClick={() => handleOpenSheet(record)}
                        />
                    </Tooltip>
                    {/* 把该文件作为 @file:<id> 引用插进 Agent 输入框（Agent 侧用 get_file 解析路径）。
                        file 引用用的是文件行 id（agent-sender 选文件时同此），不是路径。 */}
                    <AskAgentButton kind="file" id={record?.id} label={resolveFileName(record)} />
                    <Tooltip title="Add To">
                        <Button
                            type="text"
                            size="small"
                            icon={<PlusOutlined />}
                            onClick={() => void handleAddToDataset(record)}
                        />
                    </Tooltip>
                </span>
            ),
        },
    ];

    return (
        <SiderPanelLayout
            title={name}
            titleExtra={loaded ? <span className="sider-panel-count">{files.length}</span> : undefined}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
            actions={
                <Tooltip title="Refresh">
                    <Button
                        type="text"
                        size="small"
                        icon={<RedoOutlined />}
                        loading={loading}
                        onClick={() => {
                            if (collapsed) {
                                // 收起时点刷新：先展开，lazy effect 会自动加载。
                                setLoaded(false);
                                setCollapsed(false);
                                return;
                            }
                            void loadFiles();
                        }}
                    />
                </Tooltip>
            }
        >
            {loading && !loaded ? (
                <Skeleton active paragraph={{ rows: 2 }} />
            ) : files.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No files" />
            ) : (
                <Table<AnalysisNodeFileRow>
                    rowKey={(record) =>
                        String(record?.id ?? record?.file_id ?? resolveFilePath(record))
                    }
                    size="small"
                    columns={columns}
                    dataSource={files}
                    pagination={false}
                    showHeader={false}
                    loading={loading}
                />
            )}
        </SiderPanelLayout>
    );
};

export default AnalysisNodeFilesRender;
