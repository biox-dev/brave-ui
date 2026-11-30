import { Alert, Button, Flex, Popconfirm, Skeleton, Space, Tooltip, Typography } from "antd";
import { FC, useCallback, useEffect, useRef, useState } from "react";
import { ReloadOutlined, SaveOutlined } from "@ant-design/icons";
import { http } from "@/api/client/http";
import { MonacoEditor } from "@/components/react-monaco-editor";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";

/**
 * View / edit the node script file of one analysis node.
 *
 * Backed by GET/POST /analysis/:analysisNodeId/script-file, which reads and writes
 * AnalysisNode.ScriptFile() on the server: <Dir>/main.sh | main.R | main.py
 * (file name is decided by the node language, see ScriptLanguage.MainFileName).
 *
 * 与 node-command.tsx 同构：Command 看的是派生的 run.sh（command_path），
 * 本视图看的是节点自身的脚本正文（ScriptFile）。
 */
export interface NodeScriptFileProps {
    /** Analysis node DB primary key (AnalysisNode.id). */
    analysis_node_id?: string;
    node_name?: string;
    close?: () => void;
}

/** 把节点语言（shell / R / python）映射为 Monaco 的 language id。 */
const monacoLanguageOf = (language: string) => {
    switch (language) {
        case "R":
            return "r";
        case "python":
            return "python";
        default:
            return "shell";
    }
};

const NodeScriptFile: FC<NodeScriptFileProps> = ({ analysis_node_id, node_name, close }) => {
    const message = useGlobalMessage();
    const editorRef = useRef<any>(null);
    const contentRef = useRef("");
    // Last content known to be on disk; used to compute the dirty flag.
    const savedRef = useRef("");
    const [path, setPath] = useState("");
    const [language, setLanguage] = useState("shell");
    const [content, setContent] = useState("");
    const [notice, setNotice] = useState("");
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);

    const load = async () => {
        if (!analysis_node_id) {
            setNotice("analysis_node_id is required");
            return;
        }
        setLoading(true);
        setNotice("");
        try {
            const resp = await http.get(`/analysis/${analysis_node_id}/script-file`);
            const data = resp.data || {};
            const text = typeof data.content === "string" ? data.content : "";
            setPath(String(data.script_path || ""));
            setLanguage(String(data.language || "shell"));
            savedRef.current = text;
            contentRef.current = text;
            setContent(text);
            setDirty(false);
            if (!data.exists) {
                setNotice(
                    "The node script file does not exist yet (main.sh / main.R / main.py). It is written when a command node is created or updated."
                );
            }
        } catch (error: any) {
            savedRef.current = "";
            contentRef.current = "";
            setContent("");
            setDirty(false);
            setNotice(error?.message || "Failed to load the node script file");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void load();
    }, [analysis_node_id]);

    const save = useCallback(async () => {
        if (!analysis_node_id) {
            message.error("analysis_node_id is required");
            return;
        }
        const text = editorRef.current?.getValue?.() ?? contentRef.current;
        setSaving(true);
        try {
            const resp = await http.post(`/analysis/${analysis_node_id}/script-file`, { content: text });
            const data = resp.data || {};
            // 后端会归一化正文（去首尾空白 + 结尾换行），以返回值为准避免 dirty 误判。
            const saved = typeof data.content === "string" ? data.content : text;
            savedRef.current = saved;
            contentRef.current = saved;
            setContent(saved);
            setDirty(false);
            setNotice("");
            message.success("Script file saved");
        } catch {
            // 错误已由全局 axios 拦截器提示。
        } finally {
            setSaving(false);
        }
    }, [analysis_node_id, message]);

    // Ctrl/Cmd+S saves, same shortcut as the run.sh / script editors.
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                void save();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [save]);

    const handleChange = (value: string | undefined) => {
        const next = value ?? "";
        contentRef.current = next;
        setContent(next);
        setDirty(next !== savedRef.current);
    };

    return (
        <Flex vertical gap={12}>
            <Flex justify="space-between" align="center" gap={12} wrap>
                <Flex vertical gap={4} style={{ minWidth: 0 }}>
                    <Typography.Text strong>{node_name || "Node script"}</Typography.Text>
                    <Typography.Text
                        type="secondary"
                        copyable={path ? { text: path } : false}
                        style={{ wordBreak: "break-all" }}
                    >
                        {path || "script_path is empty"}
                    </Typography.Text>
                </Flex>
                <Space>
                    <Typography.Text type="secondary">language: {language || "unknown"}</Typography.Text>
                    <Popconfirm
                        title="Discard unsaved changes?"
                        disabled={!dirty}
                        onConfirm={() => void load()}
                    >
                        <Button size="small" icon={<ReloadOutlined />} loading={loading} onClick={() => {
                            if (!dirty) {
                                void load();
                            }
                        }}>
                            Reload
                        </Button>
                    </Popconfirm>
                    <Tooltip title="Save the node script file (Ctrl/Cmd+S)">
                        <Button
                            size="small"
                            color="cyan"
                            variant="solid"
                            icon={<SaveOutlined />}
                            loading={saving}
                            disabled={!analysis_node_id || loading}
                            onClick={() => void save()}
                        >
                            {dirty ? "Save *" : "Save"}
                        </Button>
                    </Tooltip>
                </Space>
            </Flex>

            {notice && <Alert type="warning" showIcon message={notice} />}

            {loading ? (
                <Skeleton active paragraph={{ rows: 8 }} />
            ) : (
                <MonacoEditor
                    value={content}
                    onChange={handleChange}
                    editorRef={editorRef}
                    defaultLanguage={monacoLanguageOf(language)}
                    height="60vh"
                />
            )}

            <Flex justify="space-between" align="center" gap={8} wrap>
                <Typography.Text type="secondary">
                    Saving writes the node script file (main.sh / main.R / main.py); run.sh is regenerated from it
                    before the next run.
                </Typography.Text>
                {close && (
                    <Button size="small" onClick={close}>
                        Close
                    </Button>
                )}
            </Flex>
        </Flex>
    );
};

export default NodeScriptFile;
