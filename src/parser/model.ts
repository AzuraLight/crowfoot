/** A column as the diagram shows it. */
export interface Column {
  name: string;
  /** Type as written in the DDL, whitespace collapsed; empty when none was given. */
  type: string;
  pk: boolean;
  fk: boolean;
  nullable: boolean;
  comment?: string;
}

/** A foreign key: `fromTable(fromCols)` references `toTable(toCols)`. */
export interface Ref {
  fromTable: string;
  fromCols: string[];
  toTable: string;
  toCols: string[];
}

export interface Table {
  name: string;
  comment?: string;
  columns: Column[];
}

export interface Schema {
  tables: Table[];
  refs: Ref[];
}
