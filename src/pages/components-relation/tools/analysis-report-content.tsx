import AnalysisList from '@/components/analysis-list';
import AnalysisPanel, { CreateAnalysisComp, UpstreamAnalysisInput, UpstreamAnalysisOutput } from '@/components/analysis-sotware-panel'
import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router';
import ComponentsDetailsRender from '../../../core/ui-renderer/ComponentsDetailsRender';
import { Card, Col, Row, Segmented } from 'antd';
import ResultList from '@/components/result-list';
import { useStoreRender } from '@/context/render/RenderProvider';
import AnalysisViewLayout from './analysis-view-layout';

const AnalysisReportContent = ({ analysisId }: any) => {


    // 


    return <Card size='small'>
        <AnalysisViewLayout
            analysisId={analysisId}
            panelView={"analysisResultView"}
        ></AnalysisViewLayout>


    </Card>
}
export default AnalysisReportContent;