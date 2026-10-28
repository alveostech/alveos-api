/** How a structured filter matches its field's values; the same operators as the frontend's filter chips. */
export enum FILTER_OPERATOR {
  // select fields: option ids
  IS_ANY_OF = "IS_ANY_OF",
  IS_NONE_OF = "IS_NONE_OF",
  // text fields: one string
  CONTAINS = "CONTAINS",
  // date fields: YYYY-MM-DD, two for BETWEEN
  BEFORE = "BEFORE",
  AFTER = "AFTER",
  BETWEEN = "BETWEEN",
}
