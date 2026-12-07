// src/components/form-components/components/index.ts
// Every component implementation, plus the `type` → implementation table the
// renderer needs. The *descriptive* half of each entry (category, editable
// properties, defaults) lives in `../registry/meta.ts`.
import type { FC } from "react";

import { BaseColorPicker } from "./base/base-color-picker";
import { BaseInput } from "./base/base-input";
import { BaseInputNumber } from "./base/base-input-number";
import { BaseSelect } from "./base/base-select";
import { BaseSwitch } from "./base/base-switch";
import { BaseTextArea } from "./base/base-textarea";
import { BaseTextAreaNum } from "./base/base-textarea-num";
import { DividerComp } from "./base/divider";
import { SelectAll } from "./base/select-all";
import { ThreeColorPicker } from "./base/three-color-picker";
import { FileSelect } from "./collected/collected-assay-select";
import { DatasetSelect } from "./collected/dataset-select";

export {
  BaseColorPicker,
  BaseInput,
  BaseInputNumber,
  BaseSelect,
  BaseSwitch,
  BaseTextArea,
  BaseTextAreaNum,
  DatasetSelect,
  DividerComp,
  FileSelect,
  SelectAll,
  ThreeColorPicker,
};

/**
 * `type` → component. Keys must match `COMPONENT_META[].type`; a missing entry
 * renders as "未知类型 <type>".
 */
export const COMPONENT_IMPLEMENTATIONS: Record<string, FC<any>> = {
  BaseInput,
  BaseInputNumber,
  BaseSelect,
  BaseSwitch,
  BaseTextArea,
  BaseTextAreaNum,
  BaseColorPicker,
  ThreeColorPicker,
  SelectAll,
  Divider: DividerComp,
  FileSelect,
  DatasetSelect,
};
