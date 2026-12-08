// src/components/form-components/components/collected/dataset-select.tsx
// Dataset picker for a whole dataset directory: the user picks one dataset of
// the active project (fetched from /data/dataset/list-by-project) and supplies
// one wildcard pattern per declared column, e.g.
//
//   columns = ["reads1", "reads2"]
//   reads1  = *_R1.fq.gz
//   reads2  = *_R2.fq.gz
//
// The backend (`analysisform`) expands the matched dataset files into one row
// per sample, deriving `node_name` from the common part of the row's file
// names (e.g. SP1_R1.fq.gz / SP1_R2.fq.gz -> "SP1"):
//
//   reads: [{ node_name: "S1", reads1: {...}, reads2: {...} }, ...]
//
// so downstream scripts can iterate `params.reads[i].reads1.path` and use
// `params.reads[i].node_name` as the sample name.
import { Button, Form, Input, Select, Space, Table, Typography } from "antd";
import { FC, useEffect, useMemo, useState } from "react";
import { SearchOutlined } from "@ant-design/icons";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import {
  listDatasetByProjectApi,
  matchDatasetFilesApi,
} from "@/api/data";
import type { DatasetItem, DatasetMatchFilesResponse } from "@/api/data";

export const DatasetSelect: FC<any> = ({
  label,
  name: name_,
  columns,
  columns_rules = [],
  rules,
  tooltip,
}) => {
  // The item may be nested inside a Form.List (`name` is then [listName, index]).
  const basePath = Array.isArray(name_) ? [...name_] : [name_];

  const form = Form.useFormInstance();
  const message = useGlobalMessage();

  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [datasetsLoading, setDatasetsLoading] = useState(false);
  const [preview, setPreview] = useState<DatasetMatchFilesResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // `columns` are the pattern keys, e.g. ["reads1", "reads2"]. Use a memoised
  // copy so the preview table does not rebuild on every keystroke.
  const columnList: string[] = useMemo(
    () => (Array.isArray(columns) ? columns.filter((item: any) => typeof item === "string" && item !== "") : []),
    [columns]
  );

  // Load the datasets bound to the caller's active project.
  useEffect(() => {
    let cancelled = false;
    setDatasetsLoading(true);
    listDatasetByProjectApi()
      .then((resp) => {
        if (!cancelled) {
          setDatasets(Array.isArray(resp?.data) ? resp.data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setDatasets([]);
      })
      .finally(() => {
        if (!cancelled) setDatasetsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const datasetOptions = useMemo(
    () =>
      datasets.map((item) => ({
        label: item.dataset_name,
        value: item.id,
      })),
    [datasets]
  );

  // Any change to dataset / patterns invalidates the previous preview. Keep the
  // watch path stable so antd does not resubscribe on every render.
  const watchPath = useMemo(() => basePath, [JSON.stringify(basePath)]);
  const formValues = Form.useWatch(watchPath, form);
  useEffect(() => {
    setPreview(null);
  }, [formValues]);

  const handlePreview = async () => {
    const datasetId = form.getFieldValue([...basePath, "dataset"]);
    if (!datasetId) {
      message.warning("Select a dataset first");
      return;
    }

    const patterns: Record<string, string> = {};
    columnList.forEach((column) => {
      const value = form.getFieldValue([...basePath, column]);
      if (typeof value === "string" && value.trim() !== "") {
        patterns[column] = value.trim();
      }
    });
    if (Object.keys(patterns).length === 0) {
      message.warning("Enter at least one match pattern");
      return;
    }

    setPreviewLoading(true);
    try {
      const resp = await matchDatasetFilesApi({
        dataset_id: String(datasetId),
        columns: columnList,
        patterns,
      });
      setPreview(resp?.data ?? null);
    } catch {
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const previewColumns = useMemo(() => {
    const order =
      preview?.columns && preview.columns.length > 0 ? preview.columns : columnList;
    return order.map((column) => ({
      title: column,
      dataIndex: column,
      key: column,
      render: (file: any) => file?.file_name ?? "-",
    }));
  }, [preview, columnList]);

  const previewData = useMemo(
    () =>
      (preview?.rows ?? []).map((row, index) => ({
        ...row,
        __key: String(index),
      })),
    [preview]
  );

  return (
    <>
      <Form.Item label={`${label} Dataset`} name={[...basePath, "dataset"]} rules={rules} tooltip={tooltip}>
        <Select
          showSearch
          allowClear
          loading={datasetsLoading}
          optionFilterProp="label"
          placeholder="Select a dataset"
          options={datasetOptions}
        />
      </Form.Item>

      {columnList.map((column, index) => (
        <div key={column}>
          <Form.Item
            label={`${column} Match Pattern`}
            name={[...basePath, column]}
            rules={[
              {
                required: columns_rules[index] ? true : false,
                message: "This field cannot be empty!",
              },
            ]}
            tooltip="Wildcards: * matches any text, ? matches one character. e.g. *_R1.fq.gz"
          >
            <Input allowClear placeholder="e.g. *_R1.fq.gz" />
          </Form.Item>
        </div>
      ))}

      <Form.Item>
        <Space direction="vertical" style={{ width: "100%" }}>
          <Space>
            <Button
              icon={<SearchOutlined />}
              loading={previewLoading}
              disabled={columnList.length === 0}
              onClick={handlePreview}
            >
              Preview matches
            </Button>
            {preview && (
              <Typography.Text type={preview.total > 0 ? "success" : "warning"}>
                {preview.total} sample(s) matched
              </Typography.Text>
            )}
          </Space>

          {preview && preview.total > 0 && (
            <Table
              size="small"
              bordered
              pagination={false}
              scroll={{ x: "max-content" }}
              rowKey="__key"
              columns={previewColumns as any}
              dataSource={previewData}
            />
          )}
        </Space>
      </Form.Item>
    </>
  );
};

export default DatasetSelect;
