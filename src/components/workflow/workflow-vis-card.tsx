import { Button, Card, Empty, Space } from "antd"
import { FC, useState } from "react"
import { renderViewButton } from "@/utils/render-view-btn"
import ViewResolver from "@/core/ui-renderer/ViewResolver"
import { invoke } from "@/core/ui-system/invokeV2"
import { ActionDispatcher } from "@/event-bus/dispatcher"
import { http } from "@/api/client/http"
import { useI18n } from "@/hooks/useI18n"

type WorkflowVisCardProps = {
    /** 工作流 DB 主键；编辑与 DAG 定义两个子视图都按它自己取数。 */
    workflow_id?: string | number
}

/**
 * 工作流编辑卡片。
 *
 * 只接收 `workflow_id`，数据由子视图（`workflow-vis` / `relationDefinitionDAG`）
 * 按 id 自行拉取，不再依赖调用方传入完整 workflow 对象。
 *
 * 直接展示编辑态 React Flow 画布（`workflow-vis`），不再提供只读预览模式。
 */
const WorkflowComponent: FC<WorkflowVisCardProps> = ({ workflow_id }) => {
    const { locale } = useI18n()
    const zh = locale !== "en_US"

    // 子视图（workflow-vis / relationDefinitionDAG）的 workflow_id 都是字符串。
    const wid = workflow_id == null || workflow_id === "" ? undefined : String(workflow_id)

    const [view, setView] = useState<any>("workflow-vis")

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

    const toolbar = (
        <Space size="small" wrap>
            {renderViewButton(view, setView, "workflow-vis", "Visualization")}
            {renderViewButton(view, setView, "relationDefinitionDAG", "DAG Definition")}
            <Button size="small" color="cyan" variant="outlined" onClick={addNode}>
                Add Node
            </Button>
        </Space>
    )

    if (!wid) {
        return <Empty description={zh ? "缺少工作流 ID" : "No workflow ID provided"} />
    }

    if (view === "relationDefinitionDAG") {
        // 沿用 DAG 定义自带的编辑器卡片。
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
        title={zh ? "工作流编辑" : "Workflow Editor"}
        height="60vh"
        headerExtra={toolbar}
    />
}
export default WorkflowComponent
