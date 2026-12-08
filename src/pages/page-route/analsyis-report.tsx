import { FC, useEffect } from "react"
import { useParams } from "react-router"
import AnalysisToolsComp from "../components-relation/tools/anlaysis-component"
import { useStoreRender } from "@/context/render/RenderProvider"

/**
 * 分析报告路由：只负责路由相关逻辑（从 URL 取 analysisId 并同步到全局 store）。
 * 页面结构（参数面板、标题栏、报告内容）全部由 AnalysisToolsComp 处理。
 */
const AnalysisReport: FC = () => {
    const { analysisId } = useParams<{ analysisId: string }>()
    const { setAnalysisId } = useStoreRender()

    useEffect(() => {
        setAnalysisId(analysisId ?? null)
        return () => {
            setAnalysisId(null)
        }
    }, [analysisId])

    if (!analysisId) {
        return null
    }

    return (
        <AnalysisToolsComp
            analysisId={analysisId}
            panelView="analysisNodePanel"
        />
    )
}

export default AnalysisReport
