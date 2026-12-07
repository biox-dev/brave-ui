// src/components/form-components/registry/meta.ts
// The catalogue of every selectable form component.
//
// This file intentionally imports **nothing** (no React, no antd, no component
// implementations) so it can be consumed by the lightweight visual editor
// without dragging the whole renderer into the bundle. The component
// implementations are wired to these descriptors in
// `../core/component-map.tsx`.
//
// ⚠️ Keep this table in sync with `COMPONENT_IMPLEMENTATIONS`: a `type` missing
// here is not offered in the editor, and a `type` missing in the map renders as
// "未知类型 xxx".
import type { ComponentMeta } from "./types";

// ---------------------------------------------------------------------------
// Group templates
// ---------------------------------------------------------------------------

/** Plain value input: text / number / switch / color. */
const INPUT_GROUPS = [
  "identity",
  "display",
  "validation",
  "depends",
  "advanced",
] as const;

/** Option list / project aware selector. */
const SELECT_GROUPS = [
  "identity",
  "display",
  "validation",
  "depends",
  "advanced",
] as const;

/** Picker whose value comes from the backend data source (file / dataset). */
const COLLECTED_GROUPS = [
  "identity",
  "io",
  "columns",
  "display",
  "validation",
  "depends",
  "advanced",
] as const;

/** Divider / label only. */
const LAYOUT_GROUPS = ["identity", "display", "advanced"] as const;

/** Child types supported by `append` inside `FileSelect`. */
const APPEND_BASIC_FIELDS = [
  "BaseInput",
  "BaseInputNumber",
  "BaseTextAreaNum",
  "BaseSelect",
] as const;

// ---------------------------------------------------------------------------
// The catalogue
// ---------------------------------------------------------------------------

export const COMPONENT_META: readonly ComponentMeta[] = [
  // ------------------------------------------------------------------ basic
  {
    type: "BaseInput",
    label: "BaseInput (single line)",
    category: "basic",
    description: "Single line text input.",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },
  {
    type: "BaseTextArea",
    label: "BaseTextArea",
    category: "basic",
    description: "Fixed multi-line text area.",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },
  {
    type: "BaseTextAreaNum",
    label: "BaseTextAreaNum (feature list)",
    category: "basic",
    description:
      "Comma separated feature list; shows how many features were entered.",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },
  {
    type: "BaseInputNumber",
    label: "BaseInputNumber",
    category: "basic",
    description: "Numeric input.",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },
  {
    type: "BaseSwitch",
    label: "BaseSwitch",
    category: "basic",
    description: "Boolean switch (true / false).",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },
  {
    type: "BaseColorPicker",
    label: "BaseColorPicker",
    category: "basic",
    description: "Single colour picker fed by the project palette.",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },
  {
    type: "ThreeColorPicker",
    label: "ThreeColorPicker (low → high)",
    category: "basic",
    description: "Three colours: low, middle, high. `initialValue` = [c1, c2, c3].",
    groups: INPUT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue"],
  },

  // ----------------------------------------------------------------- layout
  {
    type: "Divider",
    label: "Divider (section title)",
    category: "layout",
    description: "Visual section separator, `text` is the title.",
    groups: LAYOUT_GROUPS,
    layout: true,
    defaults: { text: "" },
    displayFields: ["text"],
  },

  // ----------------------------------------------------------------- select
  {
    type: "BaseSelect",
    label: "BaseSelect",
    category: "select",
    description:
      "Generic select. Options come from `dataMap[dataKey]` (or the upstream role in `resolver.accept_formats`).",
    groups: SELECT_GROUPS,
    defaults: { label: "" },
    displayFields: ["tooltip", "initialValue", "extra"],
  },
  {
    type: "SelectAll",
    label: "SelectAll",
    category: "select",
    description:
      "Sample group list with a “Select All” helper when `mode` is `multiple`.",
    groups: SELECT_GROUPS,
    defaults: { label: "" },
    renderProps: { dataKey: "sample_group_list" },
    dataFields: ["dataKey"],
    displayFields: ["tooltip", "initialValue"],
  },

  // -------------------------------------------------------------- collected
  {
    type: "FileSelect",
    label: "FileSelect",
    category: "collected",
    description:
      "Table picker over upstream results, projecting one form field per collected column.",
    groups: COLLECTED_GROUPS,
    defaults: { label: "" },
    dataFields: ["filter", "group", "groupField"],
    columnFields: ["columns", "modes", "columns_rules", "groups"],
    appendTypes: APPEND_BASIC_FIELDS,
    displayFields: ["tooltip"],
  },
  {
    type: "DatasetSelect",
    label: "DatasetSelect",
    category: "collected",
    description:
      "Dataset picker + one wildcard pattern per column (e.g. reads1=*_R1.fq.gz), expanded into one file row per sample.",
    groups: COLLECTED_GROUPS,
    defaults: { label: "" },
    dataFields: [],
    columnFields: ["columns", "columns_rules"],
    displayFields: ["tooltip"],
  },
];

/** `type` → descriptor. */
export const COMPONENT_META_BY_TYPE: Record<string, ComponentMeta> =
  Object.fromEntries(COMPONENT_META.map((meta) => [meta.type, meta]));

/** Category display order + labels for the type picker. */
export const COMPONENT_CATEGORY_LABELS: Record<
  ComponentMeta["category"],
  string
> = {
  basic: "Basic",
  layout: "Layout",
  select: "Select",
  collected: "Collected",
};
