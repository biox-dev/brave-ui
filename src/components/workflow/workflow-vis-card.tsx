import { Button, Card, Empty, Segmented, Space } from "antd"
import { FC, useState } from "react"
import { EditOutlined, EyeOutlined } from '@ant-design/icons'
import { renderViewButton } from "@/utils/render-view-btn"
import ViewResolver from "@/core/ui-renderer/ViewResolver"
import { invoke } from "@/core/ui-system/invokeV2"
import { ActionDispatcher } from "@/event-bus/dispatcher"
import { http } from "@/api/client/http"
import { useI18n } from "@/hooks/useI18n"

type WorkflowVisMode = "preview" | "edit"

type WorkflowVisCardProps = {
    /** 工作流 DB 主键；预览与 DAG 定义两个子视图都按它自己取数。 */
    workflow_id?: string | number
    /** 初始模式，默认预览。 */
    defaultMode?: WorkflowVisMode
}

/**
 * 工作流结构卡片。
 *
 * 只接收 `workflow_id`，数据由子视图（`workflow-vis` / `relationDefinitionDAG`）
 * 按 id 自行拉取，不再依赖调用方传入完整 workflow 对象。
 *
 * 预览与编辑复用同一套 React Flow 画布（`workflow-vis`），
 * 预览模式只是把拖拽 / 连线 / 选中 / 删除关掉，不再维护一份独立的静态图实现，
 * 这样两种模式的节点样式、配色、端口完全一致。
 */
const WorkflowComponent: FC<WorkflowVisCardProps> = ({ workflow_id, defaultMode = "preview" }) => {
    const { locale } = useI18n()
    const zh = locale !== "en_US"

    // 子视图（workflow-vis / relationDefinitionDAG）的 workflow_id 都是字符串。
    const wid = workflow_id == null || workflow_id === "" ? undefined : String(workflow_id)

    // 默认预览：画布可缩放 / 平移，但节点不可拖拽、不可连线、不可删除。
    const [mode, setMode] = useState<WorkflowVisMode>(defaultMode)
    const [view, setView] = useState<any>("workflow-vis")
    const readOnly = mode === "preview"

    const addNode = async () => {
        const script = await invoke.scriptPageCard.openAsync(
            {},
            { footer: null, width: 800, title: "Add Script to Node" },
        )
        if (!script?.id) return
        if (!wid) {
            console.error("workflow_id 不存在！")
            return
        }
        const resp = await http.get(`/workflow/script-to-node?scriptId=${script.id}&workflowId=${wid}`)
        ActionDispatcher.dispatch("component.invoke", {
            category: "graph",
            id: wid,
            method: "addNode",
            args: resp.data,
        })
    }

    // 预览 / 编辑切换常驻；视图切换、加节点等写操作只在编辑模式出现。
    const toolbar = (
        <Space size="small" wrap>
            <Segmented
                size="small"
                value={mode}
                onChange={(value) => setMode(value as WorkflowVisMode)}
                options={[
                    { label: zh ? "预览" : "Preview", value: "preview", icon: <EyeOutlined /> },
                    { label: zh ? "编辑" : "Edit", value: "edit", icon: <EditOutlined /> },
                ]}
            />
            {readOnly ? null : (
                <>
                    {renderViewButton(view, setView, "workflow-vis", "Visualization")}
                    {renderViewButton(view, setView, "relationDefinitionDAG", "DAG Definition")}
                    <Button size="small" color="cyan" variant="outlined" onClick={addNode}>
                        Add Node
                    </Button>
                </>
            )}
        </Space>
    )

    if (!wid) {
        return <Empty description={zh ? "缺少工作流 ID" : "No workflow ID provided"} />
    }

    if (view === "relationDefinitionDAG") {
        // DAG 定义只在编辑模式可达，沿用其自带的编辑器卡片。
        return <Card
            size="small"
            bordered={false}
            title={zh ? "DAG 定义" : "DAG Definition"}
            extra={toolbar}
        >
            <ViewResolver
                workflow_id={wid}
                view="relationDefinitionDAG"
            />
        </Card>
    }

    return <ViewResolver
        view="workflow-vis"
        workflow_id={wid}
        readOnly={readOnly}
        title={readOnly
            ? (zh ? "工作流结构" : "Workflow Structure")
            : (zh ? "工作流编辑" : "Workflow Editor")}
        // 预览嵌在概览页里，固定一个紧凑高度；编辑模式保持原有的视口高度。
        height={readOnly ? "clamp(320px, 46vh, 520px)" : "60vh"}
        headerExtra={toolbar}
    />
}
export default WorkflowComponent
