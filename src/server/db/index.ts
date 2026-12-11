import fs from 'node:fs'
import path from 'node:path'
import { Db, type Tables } from './engine'
import { defs } from './schema'
import { seedTables } from './seed'

// JSON file storage for the table data. Replace open() and save() with a real
// database client later; the services below only use the Db methods.
const FILE = path.join(process.cwd(), 'data', 'tables.json')

export function open(): Db {
  let tables: Tables | undefined
  try {
    tables = JSON.parse(fs.readFileSync(FILE, 'utf-8')) as Tables
  } catch {
    tables = undefined
  }
  const db = new Db(tables ?? seedTables(), defs)
  if (!tables) save(db)
  return db
}

export function save(db: Db): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  const tmp = `${FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(db.tables))
  fs.renameSync(tmp, FILE)
}

/** Run read-only code against the current data. */
export function read<T>(fn: (db: Db) => T): T {
  return fn(open())
}

/** Run code that changes data. Nothing is saved if it throws. */
export function write<T>(fn: (db: Db) => T): T {
  const db = open()
  const result = fn(db)
  save(db)
  return result
}

/** Throw away every change and go back to the seed data. */
export function reseed(): void {
  save(new Db(seedTables(), defs))
}
