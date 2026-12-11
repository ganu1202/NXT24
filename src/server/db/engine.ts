import { ApiError, conflict } from '../http'

/**
 * A tiny in-memory table store that enforces what the PostgreSQL schema enforces
 * (primary keys, UNIQUE, NOT NULL, foreign keys, CHECK), so a bug shows up here
 * and not for the first time when the real database is plugged in.
 */
export type Row = Record<string, unknown>

export type TableDef = {
  pk: string[]
  /** UNIQUE constraints. A key with a null column never conflicts, like SQL. */
  unique?: string[][]
  /** Partial unique indexes (CREATE UNIQUE INDEX ... WHERE ...). */
  uniqueWhere?: { cols: string[]; where: (row: Row) => boolean; message: string }[]
  /** NOT NULL columns. */
  required?: string[]
  /** CHECK (col IN (...)). */
  enums?: Record<string, readonly string[]>
  fks?: { cols: string[]; ref: string; refCols?: string[] }[]
  /** Other CHECK constraints: return an error message to reject the row. */
  check?: (row: Row) => string | null
}

export type Tables = Record<string, Row[]>

const same = (a: unknown, b: unknown) => a === b
const keyOf = (row: Row, cols: string[]) => cols.map((c) => row[c])
const hasNull = (values: unknown[]) => values.some((v) => v === null || v === undefined)

export class Db {
  constructor(
    public tables: Tables,
    private defs: Record<string, TableDef>,
  ) {}

  rows(table: string): Row[] {
    this.def(table)
    return (this.tables[table] ??= [])
  }

  private def(table: string): TableDef {
    const d = this.defs[table]
    if (!d) throw new Error(`Unknown table: ${table}`)
    return d
  }

  find(table: string, predicate: (row: Row) => boolean): Row[] {
    return this.rows(table).filter(predicate)
  }

  findOne(table: string, predicate: (row: Row) => boolean): Row | undefined {
    return this.rows(table).find(predicate)
  }

  /** Look a row up by primary key values, in the order of the table's pk columns. */
  get(table: string, ...pk: unknown[]): Row | undefined {
    const cols = this.def(table).pk
    return this.rows(table).find((row) => cols.every((c, i) => same(row[c], pk[i])))
  }

  insert(table: string, row: Row): Row {
    this.validate(table, row, undefined)
    this.rows(table).push(row)
    return row
  }

  /** Change a row in place. The merged row must still satisfy every constraint. */
  update(table: string, row: Row, patch: Row): Row {
    const merged = { ...row, ...patch }
    this.validate(table, merged, row)
    Object.assign(row, patch)
    return row
  }

  remove(table: string, row: Row): void {
    const rows = this.rows(table)
    const index = rows.indexOf(row)
    if (index >= 0) rows.splice(index, 1)
  }

  private validate(table: string, row: Row, existing: Row | undefined): void {
    const d = this.def(table)
    const others = this.rows(table).filter((r) => r !== existing)
    const bad = (message: string) => new ApiError(400, 'VALIDATION_FAILED', message)

    for (const col of d.required ?? []) {
      if (row[col] === null || row[col] === undefined) throw bad(`${table}.${col} is required`)
    }
    for (const [col, allowed] of Object.entries(d.enums ?? {})) {
      const v = row[col]
      if (v !== null && v !== undefined && !allowed.includes(v as string)) {
        throw bad(`${table}.${col} must be one of ${allowed.join(', ')}`)
      }
    }
    const pk = keyOf(row, d.pk)
    if (hasNull(pk)) throw bad(`${table} needs ${d.pk.join(', ')}`)
    if (others.some((r) => keyOf(r, d.pk).every((v, i) => same(v, pk[i])))) {
      throw conflict(`${table} already has ${d.pk.map((c, i) => `${c} ${String(pk[i])}`).join(', ')}`)
    }
    for (const cols of d.unique ?? []) {
      const k = keyOf(row, cols)
      if (hasNull(k)) continue
      if (others.some((r) => keyOf(r, cols).every((v, i) => same(v, k[i])))) {
        throw conflict(`${table} already has ${cols.join(', ')} = ${k.map(String).join(', ')}`)
      }
    }
    for (const u of d.uniqueWhere ?? []) {
      if (!u.where(row)) continue
      const k = keyOf(row, u.cols)
      if (others.some((r) => u.where(r) && keyOf(r, u.cols).every((v, i) => same(v, k[i])))) {
        throw conflict(u.message)
      }
    }
    for (const fk of d.fks ?? []) {
      const k = keyOf(row, fk.cols)
      if (hasNull(k)) continue
      const refCols = fk.refCols ?? this.def(fk.ref).pk
      const found = this.rows(fk.ref).some((r) => refCols.every((c, i) => same(r[c], k[i])))
      if (!found) throw bad(`${fk.cols.join(', ')} = ${k.map(String).join(', ')} does not exist in ${fk.ref}`)
    }
    const message = d.check?.(row)
    if (message) throw bad(message)
  }
}
