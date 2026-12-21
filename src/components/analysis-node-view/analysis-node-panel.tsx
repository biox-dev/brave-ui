import { useStoreRender } from "@/context/render/RenderProvider";
import { ViewRegistry } from "@/core/component-registry/registry-types";
import ViewResolver from "@/core/ui-renderer/ViewResolver";
import { renderCloseViewButton, renderViewButton } from "@/utils/render-view-btn";
import { Card, Divider, Flex, Popconfirm, Space, Switch } from "antd";
import axios from "axios";
import { FC, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";

type AnalysisNodePanelView = "analysisNodePage" | "analysisNodes" | "analysisEdges";

const AnalysisNodePanel: FC<any> = () => {
    const { openAnalysis, relation, analysisId, setAnalysisId, clear, setRelation, closeAnalysis, setFormParam } = useStoreRender()
    // 点击运行态 DAG 节点时按 script_db_id 过滤 analysisNodePage，再次点击同一节点取消过滤。
    const [scriptDbId, setScriptDbId] = useState<string | undefined>(undefined);
    const handleSelectScriptNode = useCallback((nextScriptDbId: string) => {
        setScriptDbId((prev) => (prev === nextScriptDbId ? undefined : nextScriptDbId));
    }, []);
    useEffect(() => {
        setScriptDbId(undefined);
    }, [analysisId]);
    // const [view, setView] = useState<AnalysisNodePanelView>("analysisNodePage");
    // const setPanelView = (nextView: string) => setView(nextView as AnalysisNodePanelView);
    // const navigate = useNavigate()

    // const [title, setTitle] = useState("")
    useEffect(() => {
        return () => {
            setAnalysisId(null)
        }
    }, [])
    return <>
        {analysisId ? (<>

            <div style={{ marginBottom: "0.5rem" }}>
                <ViewResolver
                    view="analysisNodeSnapshot"
                    analysis_id={analysisId}
                    selectedScriptDbId={scriptDbId}
                    onSelectScriptNode={handleSelectScriptNode}
                ></ViewResolver>
            </div>
            <ViewResolver
                // setTitle={setTitle}
                analysis_id={analysisId}
                script_id={scriptDbId}
                onClearScriptFilter={() => setScriptDbId(undefined)}
                view={"analysisNodePage"}
            ></ViewResolver>
        </>

        ) : null}
    </>


    // <Card size="small"
    //     // variant="borderless"
    //     title={title}
    //     extra={<Space>

    //         {renderViewButton(view, setPanelView, "analysisNodePage", "Nodes")}

    //         {renderViewButton(view, setPanelView, "analysisNodes", "DAG")}

    //         {renderViewButton(view, setPanelView, "analysisEdges", "Edges")}
    //     </Space>}

    // >


    //     {analysisId ? (<>

    //         <div style={{ marginBottom: "0.5rem" }}>
    //             <ViewResolver view="analysisNodeSnapshot" analysis_id={analysisId}></ViewResolver>
    //         </div>
    //         <ViewResolver
    //             setTitle={setTitle}
    //             analysis_id={analysisId}
    //             view={view}
    //         ></ViewResolver>
    //     </>

    //     ) : null}
    // </Card>

}

export default AnalysisNodePanel;