// import { Button } from "antd"
// import { Card, Spin, Typography } from "antd"
// import axios from "axios"
// import { FC, useEffect, useState } from "react"

// const FileBrowser: FC<any> = ({ output_dir: dir }) => {
//     const [data, setData] = useState<any>()
//     const [loading, setLoading] = useState<any>()
//     const browseOutputDir = async () => {
//         setLoading(true)
//         const resp = await axios.get(`/file-operation/list-dir?directory=${dir}`)
//         setData(resp.data)
//         setLoading(false)
//     }
//     useEffect(() => {
//         console.log("file-list-recursive dir", dir);

//         browseOutputDir()
//     }, [dir])
// return <Card title="文件列表" extra={
//     <Button size="small" color="cyan" variant="solid" onClick={browseOutputDir}>
//         刷新
//     </Button>
// }>
//     <Spin spinning={loading}>

//         <Typography>
//             <pre>{JSON.stringify(data, null, 2)}</pre>
//         </Typography>
//     </Spin>
// </Card>
// }

// export default FileBrowser


import React, { FC, useEffect, useRef, useState } from "react";
import { Breadcrumb, Button, Input, List, Popconfirm, Tooltip, message } from "antd";
import { useNavigate } from "react-router";
import SiderPanelLayout from "../common/sider-panel-layout";
import { useI18n } from "@/hooks/useI18n";
const { Search } = Input
type FileItem = {
    name: string;
    is_dir: boolean;
    size?: number;
    modified: number;
    url?: string;
};
import { FolderOutlined, FileOutlined, ReloadOutlined, UploadOutlined, FileAddOutlined, FolderAddOutlined, DeleteOutlined, EditOutlined, CloseOutlined, ArrowLeftOutlined, ImportOutlined } from "@ant-design/icons"
import { useSelector } from "react-redux";
import { http } from "@/api/client/http";
import { invoke } from "@/core/ui-system/invokeV2";
import { addFileToDatasetApi } from "@/api/data";

const joinPath = (basePath: string, name: string) => {
    if (!basePath || basePath === "/") {
        return `/${name}`
    }
    return `${basePath.replace(/\/+$/, "")}/${name}`
}






export interface SysFileBrowserProps {
    /** 兼容旧调用方；会话文件始终以 Session.WorkingDir 为根目录，不再按 type 切换。 */
    type?: string;
    path?: string;
    /** 当前会话 ID：列出 Session.WorkingDir 下的文件。 */
    sessionId?: string;
    defaultDatasetId?: string;
    onSelectFile?: (file: any) => void;
    onFileAdded?: () => void;
    onClose?: () => void;
    /** 纵向堆叠布局注入的折叠态：折叠时仅保留标题栏。 */
    collapsed?: boolean;
    /** 点击标题栏时切换折叠态。 */
    onToggleCollapse?: () => void;
    /** 允许 ViewResolver 透传额外属性（例如 view_mode）。 */
    [key: string]: unknown;
}

// path="/" type="data"

const SysFileBrowser: FC<SysFileBrowserProps> = ({ type="data", path="/", sessionId, defaultDatasetId, onSelectFile, onFileAdded, onClose, collapsed = false, onToggleCollapse }) => {
    const navigate = useNavigate()
    const { locale } = useI18n()
    const [files, setFiles] = useState<FileItem[]>([])
    const [currentPath, setCurrentPath] = useState(path)
    const [keyword, setKeyword] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [dir, setDir] = useState("")
    const [loading, setLoading] = useState(false)
    const uploadInputRef = useRef<HTMLInputElement | null>(null)
    const [messageApi, messageContextHolder] = message.useMessage()
    const limit = 100
    const { project } = useSelector((state: any) => state.user);

    const loadFiles = async (
        pathVal: string = currentPath,
        keywordVal: string = keyword,
        pageNum: number = page,
        append: boolean = false
    ) => {
        if (!sessionId) {
            setFiles([])
            setTotal(0)
            setCurrentPath(pathVal)
            return
        }
        try {
            setLoading(true)
            const res = await http.get(`/file/list-session-dir`, {
                params: {
                    session_id: sessionId,
                    path: pathVal,
                    keyword: keywordVal,
                    page: pageNum,
                    limit,
                },
            })
            const items = res.data.items ?? []
            // 懒加载：第一页替换数据，后续页追加。
            setFiles((prev) => (append ? [...prev, ...items] : items))
            setTotal(res.data.total)
            setDir(res.data.dir)
            setCurrentPath(res.data.dir || pathVal)
            setPage(pageNum)
        } catch (e: any) {
            messageApi.error(e?.response?.data?.message || "Failed to load files")
        } finally {
            setLoading(false)
        }
    }

    // 底部哨兵：进入视口自动加载下一页（滚动懒加载）。
    const hasMore = total > files.length
    const sentinelRef = useRef<HTMLDivElement | null>(null)
    useEffect(() => {
        const node = sentinelRef.current
        if (!node || typeof IntersectionObserver === "undefined" || !hasMore || loading) {
            return
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    void loadFiles(currentPath, keyword, page + 1, true)
                }
            },
            { rootMargin: "160px" }
        )
        observer.observe(node)
        return () => observer.disconnect()
    }, [currentPath, keyword, page, loading, hasMore, files.length])

    useEffect(() => {
        if (!collapsed) {
            loadFiles(path)
        }
    }, [path, project, type, sessionId, collapsed])

    const handleNavigate = (name: string) => {
        loadFiles(joinPath(currentPath, name), "", 1)
    }

    const handleBack = () => {
        const parts = currentPath.split("/").filter(Boolean)
        parts.pop()
        loadFiles("/" + parts.join("/"), "", 1)
    }

    const handleSearch = (val: string) => {
        loadFiles(currentPath, val, 1)
    }

    const handleCreateFolder = async () => {
        const folderName = window.prompt("Folder name")
        if (!folderName) {
            return
        }
        const targetPath = joinPath(currentPath, folderName)
        try {
            await http.post("/file/create-dir", {
                path: targetPath,
                type,
                session_id: sessionId,
            })
            messageApi.success("Folder created")
            loadFiles(currentPath, keyword, 1)
        } catch (e: any) {
            messageApi.error(e?.response?.data?.message || "Failed to create folder")
        }
    }

    const handleCreateFile = async () => {
        const fileName = window.prompt("File name")
        if (!fileName) {
            return
        }
        try {
            await http.post("/file/create-file", {
                path: currentPath,
                name: fileName,
                content: "",
                overwrite: false,
                type,
                session_id: sessionId,
            })
            messageApi.success("File created")
            loadFiles(currentPath, keyword, 1)
        } catch (e: any) {
            messageApi.error(e?.response?.data?.message || "Failed to create file")
        }
    }

    const handleDelete = async (file: FileItem) => {
        try {
            await http.post("/file/delete", {
                path: joinPath(currentPath, file.name),
                type,
                session_id: sessionId,
            })
            messageApi.success("Deleted")
            loadFiles(currentPath, keyword, 1)
        } catch (e: any) {
            messageApi.error(e?.response?.data?.message || "Failed to delete")
        }
    }

    const handleRename = async (file: FileItem) => {
        const nextName = window.prompt("New name", file.name)
        if (!nextName || nextName === file.name) {
            return
        }
        try {
            await http.post("/file/move", {
                source_path: joinPath(currentPath, file.name),
                target_path: joinPath(currentPath, nextName),
                overwrite: false,
                type,
                session_id: sessionId,
            })
            messageApi.success("Renamed")
            loadFiles(currentPath, keyword, 1)
        } catch (e: any) {
            messageApi.error(e?.response?.data?.message || "Failed to rename")
        }
    }

    const handleUploadClick = () => {
        uploadInputRef.current?.click()
    }

    const handleUploadFile: React.ChangeEventHandler<HTMLInputElement> = async (event) => {
        const file = event.target.files?.[0]
        if (!file) {
            return
        }
        const formData = new FormData()
        formData.append("file", file)
        formData.append("path", currentPath)
        formData.append("type", type)
        if (sessionId) {
            formData.append("session_id", sessionId)
        }
        try {
            await http.post("/file/upload", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            })
            messageApi.success("Uploaded")
            loadFiles(currentPath, keyword, 1)
        } catch (e: any) {
            messageApi.error(e?.response?.data?.message || "Failed to upload")
        } finally {
            event.target.value = ""
        }
    }

    const handleSelectFile = (file: FileItem) => {
        const path = joinPath(currentPath, file.name)
        onSelectFile?.({
            path: path,
            file: file.name,
            type: type
        })
    }

    const handleOpenFile = (file: FileItem) => {
        if (!file.url) {
            messageApi.warning("File URL is missing")
            return
        }
        navigate(`/preview/file?url=${encodeURIComponent(file.url)}`)
    }

    const handleAddToDataset = async (file: FileItem) => {
        const sessionRelativePath = joinPath(currentPath, file.name)
        if (!sessionRelativePath) {
            messageApi.error("Invalid file path")
            return
        }
        // 会话文件位于 <projectDir>/sessions/<sessionID>/ 下，AddFileToDataset 的
        // source=data 路径相对于项目数据目录，因此这里拼上 sessions/<sessionID> 前缀。
        const filePath = sessionId
            ? `/sessions/${sessionId}${sessionRelativePath}`
            : sessionRelativePath
        try {
            // 调用方已指定数据集（例如从该数据集的文件页打开）时跳过选择数据集。
            let datasetId = defaultDatasetId
            if (!datasetId) {
                const dataset = await invoke.datasetProjectPage.openDrawerAsync({}, {
                    width: 600,
                    title: "Select Dataset",
                })
                datasetId = dataset?.id
            }
            if (!datasetId) {
                return
            }
            const result = await invoke.selectFileRole.openDrawerAsync(
                { defaultFileName: file.name, path: filePath },
                { width: 450, title: "Add File to Dataset" }
            )
            await addFileToDatasetApi({
                dataset_id: datasetId,
                path: result.path,
                // this browser always lists the project data dir, so paths are
                // relative to base_dir/data/<project_id>
                source: "data",
                role: result.role,
                file_name: result.file_name || undefined,
                is_copy: result.is_copy,
            })
            messageApi.success("File added to dataset")
            onFileAdded?.()
        } catch (error) {
            console.log("Dataset selection cancelled or failed", error)
        }
    }

    const pathSegments = currentPath.split("/").filter(Boolean)

    return (
        <SiderPanelLayout
            title={<Tooltip title={dir}>{locale === 'en_US' ? 'Session files' : '会话文件'}</Tooltip>}
            titleExtra={total > 0 ? <span className="sider-panel-count">{total}</span> : undefined}
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            actions={(
                <>
                    {onClose && (
                        <Tooltip title="Close">
                            <Button type="text" size="small" icon={<CloseOutlined />} onClick={onClose} />
                        </Tooltip>
                    )}
                    <Tooltip title="New Folder">
                        <Button type="text" size="small" icon={<FolderAddOutlined />} onClick={handleCreateFolder} />
                    </Tooltip>
                    <Tooltip title="New File">
                        <Button type="text" size="small" icon={<FileAddOutlined />} onClick={handleCreateFile} />
                    </Tooltip>
                    <Tooltip title="Upload">
                        <Button type="text" size="small" icon={<UploadOutlined />} onClick={handleUploadClick} />
                    </Tooltip>
                    <input
                        ref={uploadInputRef}
                        type="file"
                        style={{ display: "none" }}
                        onChange={handleUploadFile}
                    />
                    {currentPath !== "/" && (
                        <Tooltip title="Back">
                            <Button type="text" size="small" icon={<ArrowLeftOutlined />} onClick={handleBack} />
                        </Tooltip>
                    )}
                    <Tooltip title="Refresh">
                        <Button
                            type="text"
                            size="small"
                            icon={<ReloadOutlined />}
                            onClick={() => loadFiles(currentPath)}
                        />
                    </Tooltip>
                </>
            )}
            subHeader={(
                <Breadcrumb style={{ marginBottom: 4 }}>
                    <Breadcrumb.Item>
                        <a onClick={() => loadFiles("/")}>root</a>
                    </Breadcrumb.Item>
                    {pathSegments.map((seg: any, index: any) => (
                        <Breadcrumb.Item key={index}>
                            <a
                                onClick={() => {
                                    const subPath = "/" + pathSegments.slice(0, index + 1).join("/")
                                    loadFiles(subPath)
                                }}
                            >
                                {seg}
                            </a>
                        </Breadcrumb.Item>
                    ))}
                </Breadcrumb>
            )}
        >
            <div style={{ padding: "4px 8px" }}>
                {messageContextHolder}
                <Search
                    placeholder="Search file name"
                    enterButton="Search"
                    allowClear
                    size="small"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onSearch={handleSearch}
                    style={{ marginBottom: 4 }}
                />

                <List
                    size="small"
                    loading={loading}
                    dataSource={files}
                    locale={{ emptyText: "No files" }}
                    renderItem={(file) => (
                        <List.Item style={{ padding: 0, borderBottom: "none" }}>
                            <div className="project-report-item" style={{ width: "100%", padding: "5px 8px" }}>
                                {file.is_dir ? (
                                    <FolderOutlined className="project-report-item-icon" />
                                ) : (
                                    <FileOutlined className="project-report-item-icon" />
                                )}
                                <div
                                    className="project-report-item-text"
                                    style={{ cursor: file.is_dir ? "pointer" : "default" }}
                                    onClick={() => file.is_dir && handleNavigate(file.name)}
                                >
                                    <span className="project-report-item-title">{file.name}</span>
                                    {!file.is_dir && (
                                        <span className="project-report-item-meta">
                                            {((file.size || 0) / 1024).toFixed(1)} KB
                                        </span>
                                    )}
                                </div>
                                <span
                                    className="project-report-item-actions"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    {file.is_dir ? (
                                        <Tooltip title="Enter">
                                            <Button
                                                type="text"
                                                size="small"
                                                icon={<ArrowLeftOutlined rotate={180} />}
                                                onClick={() => handleNavigate(file.name)}
                                            />
                                        </Tooltip>
                                    ) : (
                                        <>
                                            <Tooltip title="Open">
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<FileOutlined />}
                                                    onClick={() => handleOpenFile(file)}
                                                />
                                            </Tooltip>
                                            <Tooltip title="Add To">
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<ImportOutlined />}
                                                    onClick={() => handleAddToDataset(file)}
                                                />
                                            </Tooltip>
                                            <Tooltip title="Rename">
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<EditOutlined />}
                                                    onClick={() => handleRename(file)}
                                                />
                                            </Tooltip>
                                            <Popconfirm
                                                title="Delete this file?"
                                                description={file.name}
                                                onConfirm={() => handleDelete(file)}
                                                okText="Delete"
                                                cancelText="Cancel"
                                            >
                                                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                                            </Popconfirm>
                                        </>
                                    )}
                                </span>
                            </div>
                        </List.Item>
                    )}
                />
                <div ref={sentinelRef} style={{ height: 1 }} aria-hidden />
                {loading && files.length > 0 && (
                    <div style={{ textAlign: "center", padding: "6px 0", fontSize: 12, opacity: 0.65 }}>
                        Loading more…
                    </div>
                )}
                {!hasMore && files.length > 0 && (
                    <div style={{ textAlign: "center", padding: "6px 0", fontSize: 12, opacity: 0.5 }}>
                        No more files
                    </div>
                )}
            </div>
        </SiderPanelLayout>
    )
}


export default SysFileBrowser
