// src/components/form-components/core/scope.ts
// 表单项作用域 → 表单字段路径。
//
// 工作流表单里同一个脚本可能被多个节点（node_id）复用，节点的脚本输入可能同名
// （例如两个 prokka 节点都有 species）。后端 GetFormJSONByWorkflowID 会把这些
// 表单项标记为 scope="node" + owner_id=<node_id>，提交值收敛到
// `nodes.<node_id>.<input_name>`；工作流级输入（scope="workflow"）保持顶层字段名。
//
// 前端只需要在渲染前把每个表单项「本地名字」展开成最终的表单路径，antd 的
// Form.Item name 支持数组路径，表单值天然就长成后端约定的嵌套结构。
export const NODE_PARAMS_KEY = "nodes";

const isNodeScoped = (item: any): boolean =>
  item?.scope === "node" &&
  typeof item?.owner_id === "string" &&
  item.owner_id.trim() !== "";

/** 把表单项内的一个本地字段名展开成最终表单路径（数组）。 */
export const scopedFieldPath = (item: any, name: any): any => {
  if (!isNodeScoped(item) || name == null || name === "") {
    return name;
  }
  const prefix = [NODE_PARAMS_KEY, item.owner_id];
  return Array.isArray(name) ? [...prefix, ...name] : [...prefix, name];
};

/** 递归展开 depends 里的字段名（数组 / {and} / {or} / {name,value}）。 */
const scopeDepends = (depends: any, item: any): any => {
  if (!depends) return depends;
  if (Array.isArray(depends)) {
    return depends.map((d: any) => ({ ...d, name: scopedFieldPath(item, d.name) }));
  }
  if (depends.or) {
    return { ...depends, or: depends.or.map((d: any) => scopeDepends(d, item)) };
  }
  if (depends.and) {
    return { ...depends, and: depends.and.map((d: any) => scopeDepends(d, item)) };
  }
  if (depends.name) {
    return { ...depends, name: scopedFieldPath(item, depends.name) };
  }
  return depends;
};

/**
 * 渲染前的表单项：把 name / depends / filter / group 里引用的字段名按作用域展开，
 * 并去掉只用于分组的 scope 元数据（避免透传到 DOM 元素上）。
 */
export const prepareScopedFormItem = (item: any): any => {
  if (!item) return item;
  const { scope, owner_id, owner_name, ...rest } = item;
  const name = scopedFieldPath(item, rest.name);
  const filter = Array.isArray(rest.filter)
    ? rest.filter.map((f: any) => ({ ...f, name: scopedFieldPath(item, f.name) }))
    : rest.filter;
  return {
    ...rest,
    name,
    depends: scopeDepends(rest.depends, item),
    filter,
    group: scopedFieldPath(item, rest.group),
  };
};

/** 表单项所属节点（用于分组标题）；工作流级表单项返回空串。 */
export const formItemOwnerID = (item: any): string =>
  isNodeScoped(item) ? String(item.owner_id) : "";
