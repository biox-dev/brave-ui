// src/components/form-components/core/form-json-comp.tsx
// Renders a whole `formJson` array.
//
// Layout is one `Col` per item (`item.col`, defaulting to 24). Items declaring
// `depends` are wrapped in a `Form.Item` with `shouldUpdate`, scoped to only the
// fields that item actually watches, so unrelated keystrokes do not re-render
// the form.
import { Col, Divider, Form, Row } from "antd";
import { Fragment, FC, memo, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { checkDepends, extractDependsNames } from "./depends";
import { ComponentsRender } from "./components-render";
import { componentMap } from "./component-map";
import { formItemOwnerID, prepareScopedFormItem } from "./scope";

const RANK_OPTIONS = [
  { label: "SGB", value: "SGB" },
  { label: "SPECIES", value: "SPECIES" },
  { label: "GENUS", value: "GENUS" },
  { label: "FAMILY", value: "FAMILY" },
  { label: "ORDER", value: "ORDER" },
  { label: "CLASS", value: "CLASS" },
  { label: "PHYLUM", value: "PHYLUM" },
];

/** 读取一个表单字段值；`name` 可能是数组路径（节点作用域字段）。 */
const fieldValueOf = (values: any, name: any) => {
  const path = Array.isArray(name) ? name : [name];
  let cur = values;
  for (const segment of path) {
    if (cur == null) return undefined;
    cur = cur[segment];
  }
  return cur;
};

export const FormJsonComp: FC<any> = memo(
  ({ formJson, dataMap = {}, analysisResultId }) => {
    const { projectObj } = useSelector((state: any) => state.user);
    const [parameter, setParameter] = useState<any>();

    useEffect(() => {
      if (projectObj?.parameter) {
        try {
          setParameter(JSON.parse(projectObj?.parameter));
        } catch (e) {
          setParameter({});
        }
      }
    }, [projectObj?.parameter]);

    // Hooks must run before this bail-out, otherwise switching from "no
    // formJson" to "formJson" would change the hook count between renders.
    if (!formJson) return null;

    const getGroupField = () => {
      if (!projectObj?.metadata_form) return [];
      return projectObj?.metadata_form.map((item: any) => ({
        label: item.label,
        value: item.name,
      }));
    };

    // Data sources that do not come from the analysis result: project level
    // constants injected on top of `dataMap`.
    const constDataMap = {
      rank: RANK_OPTIONS,
      group_field: getGroupField(),
    };

    // 工作流表单里，同一个脚本可被多个节点复用（同名输入），后端给这类表单项打了
    // scope=node + owner_id。渲染前把字段名展开成 nodes.<node_id>.<name> 的表单路径，
    // 并在节点切换处插入分组标题，避免同名参数互相覆盖、也便于用户区分所属节点。
    let lastOwner = "";
    const prepared: { item: any; header: string }[] = formJson.map((it: any) => {
      const owner = formItemOwnerID(it);
      const header = owner !== "" && owner !== lastOwner ? it?.owner_name || owner : "";
      lastOwner = owner;
      return { item: prepareScopedFormItem(it), header };
    });

    return (
      <Row gutter={[8, 0]}>
        {prepared.map(({ item: it, header }, index: any) => {
          const dependNames = [...new Set(extractDependsNames(it.depends))];

          const renderItem = () => (
            <Fragment key={index}>
              {header ? (
                <Col span={24}>
                  <Divider orientation="left" orientationMargin={0} style={{ margin: "8px 0" }}>
                    {header}
                  </Divider>
                </Col>
              ) : null}
              <Col span={it?.col ? it?.col : 24}>
                <ComponentsRender
                  projParameter={parameter}
                  analysisResultId={analysisResultId}
                  {...it}
                  dataMap={dataMap}
                  componentMap={componentMap}
                  constDataMap={constDataMap}
                ></ComponentsRender>
              </Col>
            </Fragment>
          );

          // No `depends` → nothing to watch, do not subscribe to form updates.
          if (!it.depends) return renderItem();

          return (
            <Form.Item
              key={index}
              noStyle
              shouldUpdate={(prev, cur) =>
                dependNames.some(
                  (name) => fieldValueOf(prev, name) !== fieldValueOf(cur, name)
                )
              }
            >
              {({ getFieldValue }) =>
                checkDepends(it.depends, getFieldValue) ? renderItem() : null
              }
            </Form.Item>
          );
        })}
      </Row>
    );
  },
  // The form is driven by `formJson` + `dataMap`; anything else changing should
  // not re-render it (it holds a lot of state and network-loaded options).
  (prevProps, nextProps) => JSON.stringify(prevProps) === JSON.stringify(nextProps)
);

export default FormJsonComp;
