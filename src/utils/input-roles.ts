// src/utils/input-roles.ts
// Shared analysis role vocabulary. An analysis form input's
// `resolver.accept_formats` matches its candidates against these roles, so the
// editor reads its option list from here instead of keeping a private copy.

/** Role values describing how a sequenced sample was generated. */
export const INPUT_ROLE_OPTIONS = [
  { label: "WGS_SHORT_READ", value: "WGS_SHORT_READ" },
  { label: "WGS_LONG_READ", value: "WGS_LONG_READ" },
  { label: "WES_SHORT_READ", value: "WES_SHORT_READ" },
  { label: "RNA_SEQ_SHORT_READ", value: "RNA_SEQ_SHORT_READ" },
  { label: "RNA_SEQ_LONG_READ", value: "RNA_SEQ_LONG_READ" },
];
