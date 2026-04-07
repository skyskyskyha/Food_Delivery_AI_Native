const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");
const { insertSeedData } = require("./seed");
const { SEED_VERSION } = require("./seed-data");

const dataDir = path.join(__dirname, "../../data");
const dbPath = path.join(dataDir, "food_delivery.db");
const schemaPath = path.join(__dirname, "schema.sql");

let SQL;
let db;
let transactionDepth = 0;

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

function saveDb() {
  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

function createEmptyDb() {
  db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON;");
}

function openDb() {
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
    db.run("PRAGMA foreign_keys = ON;");
    return;
  }

  createEmptyDb();
}

function resetDbFile() {
  createEmptyDb();
  saveDb();
}

function runSchema() {
  const schema = fs.readFileSync(schemaPath, "utf8");
  db.run(schema);
  saveDb();
}

function query(sql, params = []) {
  const statement = db.prepare(sql);
  statement.bind(params);
  const rows = [];
  while (statement.step()) {
    rows.push(statement.getAsObject());
  }
  statement.free();
  return rows;
}

function get(sql, params = []) {
  return query(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  const result = {
    lastInsertRowid: get("SELECT last_insert_rowid() AS id")?.id || 0,
    changes: get("SELECT changes() AS count")?.count || 0,
  };
  if (transactionDepth === 0) {
    saveDb();
  }
  return result;
}

function withTransaction(callback) {
  transactionDepth += 1;
  db.run("BEGIN TRANSACTION");
  try {
    const result = callback();
    db.run("COMMIT");
    transactionDepth -= 1;
    if (transactionDepth === 0) {
      saveDb();
    }
    return result;
  } catch (error) {
    transactionDepth -= 1;
    try {
      db.run("ROLLBACK");
    } catch (_rollbackError) {
      // SQLite may already close the transaction when an inner statement fails.
    }
    throw error;
  }
}

function getSeedVersion() {
  const metaExists = get(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'app_meta'"
  );
  if (!metaExists) {
    return null;
  }

  return get("SELECT value FROM app_meta WHERE key = 'seed_version'")?.value || null;
}

function initializeFreshDatabase() {
  resetDbFile();
  runSchema();
  insertSeedData({ run, get, withTransaction });
}

async function initDb() {
  SQL = await initSqlJs();
  openDb();

  const currentSeedVersion = getSeedVersion();
  if (currentSeedVersion !== SEED_VERSION) {
    initializeFreshDatabase();
    return;
  }

  runSchema();
}

module.exports = {
  initDb,
  query,
  get,
  run,
  withTransaction,
};
