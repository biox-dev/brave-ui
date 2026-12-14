// src/components/form-components/components/collected/collected-file-select.tsx
// Table picker over the results of upstream analyses. For every collected column
// it projects one extra form field (`<name>.<column>`, plus `<column>_group`
// when the matching `groups[i]` flag is set) and keeps `node_name` in sync with
// the group names.
import { Button, Form, Input, Select, Space } from "antd";
import { FC, useEffect, useRef, useState } from "react";
import { TableOutlined, UnorderedListOutlined } from "@ant-design/icons";
import { useStoreForm } from "@/context/form/FormProvider";
import { invoke } from "@/core/ui-system/invokeV2";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import { getFileColumnsApi } from "@/api/data";
import { BaseInput } from "../base/base-input";
import { BaseInputNumber } from "../base/base-input-number";
import { BaseSelect } from "../base/base-select";
import { BaseTextAreaNum } from "../base/base-textarea-num";

/** filter 字段路径的稳定键（路径可能是数组）。 */
const filterFieldKey = (name: any) => JSON.stringify(name ?? "");

/** 按路径（字符串或数组）读取表单值。 */
const getFieldPathValue = (values: any, name: any) => {
  const path = Array.isArray(name) ? name : [name];
  let cur = values;
  for (const segment of path) {
    if (cur == null) return undefined;
    cur = cur[segment];
  }
  return cur;
};

/**
 * Renders the `append` sub-fields of a FileSelect row. Only the `Base*` children
 * are supported (see `registry/meta.ts → appendTypes`); each child is given the
 * row's name as prefix so its value lands under `<row>.<child>`.
 */
const AppendBaseFields: FC<{ append?: any; prefix: any[] }> = ({
  append,
  prefix,
}) => {
  if (!Array.isArray(append)) return null;

  return (
    <>
      {append.map((item: any, index: number) => {
        const { name, type, ...rest } = item;
        const childName = [...prefix, name];
        return (
          <div key={index}>
            {type === "BaseTextAreaNum" && (
              <BaseTextAreaNum name={childName} {...rest} />
            )}
            {type === "BaseSelect" && <BaseSelect name={childName} {...rest} />}
            {type === "BaseInput" && <BaseInput name={childName} {...rest} />}
            {type === "BaseInputNumber" && (
              <BaseInputNumber name={childName} {...rest} />
            )}
          </div>
        );
      })}
    </>
  );
};

export const FileSelect: FC<any> = ({
  label,
  modes = [],
  columns,
  append,
  groups,
  name: name_,
  columns_rules = [],
  rules,
  data,
  filter,
  group,
  resolver,
  groupField: groupField_,
  analysisResultId,
  // io_schema 里 `multiple: true` 才允许多选文件。选中多个文件时不再渲染
  // 列 / sheet 选择器（直接把整张表作为输入），`request_param.<name>.file`
  // 变成 id 数组。
  multiple = false,
}) => {
  const [options, setOptions] = useState<any>([]);
  const [collectFiles, setCollectFiles] = useState<any>([]);
  // Raw columns of the selected file. Flat array for tsv/csv, or a
  // { sheetName: column[] } map for Excel workbooks.
  const [fileColumns, setFileColumns] = useState<any>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  // 正在按需拉取列（/data/file/columns）时置为 true，供下拉框展示 loading。
  const [columnsLoading, setColumnsLoading] = useState(false);
  const { addColumns } = useStoreForm();
  const message = useGlobalMessage();
  // 表单字段路径：普通脚本表单是字符串 name，工作流节点作用域下是
  // ["nodes", <node_id>, <input_name>] 这样的数组。统一用完整路径 basePath，
  // 所有子字段（file / sheet / 列 / 分组名 / append）都拼在它后面。
  const basePath = Array.isArray(name_) ? [...name_] : [name_];
  // 同一路径的稳定字符串，用作 effect 依赖（basePath 每次渲染都是新数组）。
  const basePathKey = basePath.join(".");

  const form = Form.useFormInstance();

  // filter[].name 已被 FormJsonComp 按作用域展开成完整路径（可能是数组），
  // 直接按路径取值，不能只认顶层字段名。
  const customFilterValue = Form.useWatch((values) => {
    if (!Array.isArray(filter) || filter.length === 0) return {};
    return Object.fromEntries(
      filter.map((f: any) => [filterFieldKey(f.name), getFieldPathValue(values, f.name)])
    );
  }, form);

  const groupField = Form.useWatch(group, form);
  const groupFormValues = Form.useWatch(basePath, form);
  const selectCollectFileValue = Form.useWatch([...basePath, "file"], form);
  const selectSheet = Form.useWatch([...basePath, "sheet"], form);

  // 值可能是单个 id（老数据 / 上游绑定）或多选后的 id 数组，统一成数组处理。
  const selectedFileIds: any[] = (
    Array.isArray(selectCollectFileValue)
      ? selectCollectFileValue
      : selectCollectFileValue != null && selectCollectFileValue !== ""
        ? [selectCollectFileValue]
        : []
  ).filter((id: any) => id != null && id !== "");
  // 选中多个文件时不再需要列 / sheet：后端会把每个文件解析成一条记录。
  const isMultiFile = selectedFileIds.length > 1;
  const selectCollectFile = selectedFileIds[0];
  const selectedFile = Array.isArray(data)
    ? data.find((it: any) => it.id == selectCollectFile)
    : undefined;

  // 开启多选后，存量单个 id 要补成数组，否则 antd Select（mode=multiple）显示为空。
  useEffect(() => {
    if (!multiple) return;
    if (selectCollectFileValue == null || selectCollectFileValue === "") return;
    if (Array.isArray(selectCollectFileValue)) return;
    form.setFieldValue([...basePath, "file"], [selectCollectFileValue]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiple, selectCollectFileValue, form, basePathKey]);

  useEffect(() => {
    if (data && Array.isArray(data)) {
      const collectedFiles = data.map((it: any) => ({
        label: `${it.label}`,
        value: it.id,
      }));
      setCollectFiles(collectedFiles);
    }
  }, [data]);

  // The CollectedFileList drawer is rendered from a params snapshot, so it would
  // otherwise keep the `data` captured when it opened and never see upstream
  // refreshes. Keep a live copy here and expose a subscription the drawer uses
  // to re-sync after `loadParams` (and any other data change).
  const dataRef = useRef<any>(data);
  const dataListenersRef = useRef<Set<(value: any) => void>>(new Set());
  useEffect(() => {
    dataRef.current = data;
    dataListenersRef.current.forEach((listener) => listener(data));
  }, [data]);
  const subscribeData = (listener: (value: any) => void) => {
    dataListenersRef.current.add(listener);
    listener(dataRef.current);
    return () => {
      dataListenersRef.current.delete(listener);
    };
  };

  // 后端不再在文件列表里内联 columns（buildCompatFileItem），因此选中的文件
  // 只要 role=TABLE 就按需调用 /data/file/columns 获取列：tsv/csv 返回扁平数组，
  // Excel 返回 { sheetName: [...] }。
  useEffect(() => {
    setFileColumns(null);
    setSheetNames([]);
    setColumnsLoading(false);

    if (!selectCollectFile || isMultiFile || !Array.isArray(data)) return;

    const fileObj = data.find((it: any) => it.id == selectCollectFile);
    if (!fileObj) return;

    if (fileObj.role !== "TABLE") {
      // 兼容：payload 仍带内联 columns 时直接使用。
      if (fileObj.columns) setFileColumns(fileObj.columns);
      return;
    }

    let cancelled = false;
    setColumnsLoading(true);
    const fileId = String(fileObj.file_id ?? fileObj.id ?? selectCollectFile);
    getFileColumnsApi(fileId)
      .then((resp: any) => {
        if (cancelled) return;
        setFileColumns(resp?.data?.columns ?? null);
      })
      .catch(() => {
        if (!cancelled) setFileColumns(null);
      })
      .finally(() => {
        if (!cancelled) setColumnsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [data, selectCollectFile, isMultiFile]);

  // 根据已获取的列构建下拉选项：Excel 需要先确定 sheet（保留上次选择或退回第一个）。
  useEffect(() => {
    if (!fileColumns) {
      setOptions([]);
      return;
    }

    let columnList: any[] = [];
    if (Array.isArray(fileColumns)) {
      // tsv / csv：扁平列数组，没有 sheet 维度。
      setSheetNames([]);
      columnList = fileColumns;
    } else if (typeof fileColumns === "object") {
      const sheets = Object.keys(fileColumns);
      setSheetNames(sheets);
      const activeSheet =
        selectSheet && sheets.includes(selectSheet) ? selectSheet : sheets[0];
      if (activeSheet && activeSheet !== selectSheet) {
        form.setFieldValue([...basePath, "sheet"], activeSheet);
      }
      columnList =
        activeSheet && Array.isArray(fileColumns[activeSheet]) ? fileColumns[activeSheet] : [];
    }

    let columnsData = columnList.map((it: any) => ({
      label: it.columns_name,
      value: it.columns_name,
      ...it,
    }));

    if (filter && customFilterValue) {
      columnsData = filter.reduce((result: any, filterHandle: any) => {
        return result.filter((item: any) => {
          return filterHandle.method(item) === customFilterValue[filterFieldKey(filterHandle.name)];
        });
      }, columnsData);

      columnsData = columnsData.map((it: any) => {
        const { label, id, value, ...rest } = it;
        return {
          label: `${it.label}(${filter[0].method(it)})`,
          value: it.value,
          ...rest,
        };
      });
    }

    setOptions(columnsData);
    addColumns(basePath.join("."), columnsData);
  }, [fileColumns, selectSheet, filter, customFilterValue, groupField]);

  // `node_name` is derived from the selected group names, so downstream nodes can
  // reference this selection by a stable name.
  useEffect(() => {
    if (!Array.isArray(columns) || columns.length === 0) return;

    const nodeName = columns
      .map((item: any) => groupFormValues?.[`${item}_group`])
      .filter((value: any) => typeof value === "string" && value.trim() !== "")
      .map((value: string) => value.trim())
      .join("_vs_");

    if ((groupFormValues?.node_name ?? "") !== nodeName) {
      form.setFieldValue([...basePath, "node_name"], nodeName || undefined);
    }
  }, [columns, groupFormValues, form, basePath]);

  // 使用选中的 `[name, "file"]` 打开文件预览弹窗。select 的值是文件主键 id，
  // 预览接口需要业务 file_id，因此先回查 data 取 file_id（缺失时退回主键）。
  const handleOpenSheet = () => {
    const fileId = String(selectedFile?.file_id ?? selectCollectFile ?? "").trim();
    if (!fileId) {
      message.error("Invalid file id");
      return;
    }
    invoke.filePreview.open(
      { file_id: fileId },
      { width: "90%", title: `File: ${selectedFile?.file_name ?? fileId}`, footer: null }
    );
  };

  // 打开收集到的全部 data 详情列表（invoke 弹窗），可只读查看并在此直接
  // 打开 sheet / 编辑 / 删除；从列表中选择一行则回填为当前文件。
  const handleOpenFileList = async () => {
    try {
      const selected = await invoke.collectedFileList.openDrawerAsync(
        { data, title: `${label} Files`, resolver, subscribeData },
        { width: 900, title: `${label} Files` }
      );
      if (selected?.id != null) {
        form.setFieldValue(
          [...basePath, "file"],
          multiple ? [selected.id] : selected.id
        );
      }
    } catch {
      // user cancelled
    }
  };

  // Excel 文件的 sheet 选择器：根据文件格式立即渲染（拉取列期间显示 loading），
  // 避免等接口返回后 sheet 才突然出现造成布局跳动。
  const excelSelected =
    !!selectCollectFile &&
    ["xlsx", "xlsm", "xls"].includes(
      String(selectedFile?.format ?? "").toLowerCase().trim()
    );
  const showSheetField = !isMultiFile && (excelSelected || sheetNames.length > 0);

  return (
    <>
    {/* {JSON.stringify(resolver)} */}
      <Form.Item label={`${label} File`}>
        <Space.Compact style={{ width: "100%" }}>
          <Form.Item name={[...basePath, "file"]} rules={rules} noStyle>
            <Select
              showSearch
              optionFilterProp="label"
              filterOption={(input: string, option: any) =>
                String(option?.label ?? "")
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              options={collectFiles}
              mode={multiple ? "multiple" : undefined}
              allowClear
              placeholder={multiple ? "Select one or more files" : undefined}
            ></Select>
          </Form.Item>
          <Button
            icon={<TableOutlined />}
            disabled={!selectCollectFile}
            onClick={handleOpenSheet}
          >
            Open
          </Button>
          <Button
            icon={<UnorderedListOutlined />}
            disabled={!Array.isArray(data) || data.length === 0}
            onClick={handleOpenFileList}
          >
            List
          </Button>
        </Space.Compact>
      </Form.Item>

      <Form.Item style={{ display: "none" }} label={`Node Name`} name={[...basePath, `node_name`]}>
        <Input placeholder="Auto generated from group names" />
      </Form.Item>

      {showSheetField && (
        <Form.Item label={`${label} Sheet`} name={[...basePath, "sheet"]}>
          <Select
            loading={columnsLoading}
            options={sheetNames.map((sheet) => ({ label: sheet, value: sheet }))}
          ></Select>
        </Form.Item>
      )}

      {columns &&
        Array.isArray(columns) &&
        columns.map((item: any, index: any) => (
          <div key={index}>
            {/* 多选文件时整表输入，不再逐列指定 */}
            {!isMultiFile && (
              <Form.Item
                label={`${item} Columns`}
                name={[...basePath, item]}
                rules={[
                  {
                    required: columns_rules[index] ? true : false,
                    message: "This field cannot be empty!",
                  },
                ]}
              >
                <Select
                  showSearch
                  allowClear
                  loading={columnsLoading}
                  mode={modes[index] ? "multiple" : undefined}
                  filterOption={(input: any, option: any) =>
                    (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
                  }
                  options={options}
                ></Select>
              </Form.Item>
            )}

            {groups && groups[index] != 0 && (
              <Form.Item label={`${item} Group Name`} name={[...basePath, `${item}_group`]}>
                <Input></Input>
              </Form.Item>
            )}
          </div>
        ))}

      <AppendBaseFields append={append} prefix={basePath} />
    </>
  );
};

export default FileSelect;
