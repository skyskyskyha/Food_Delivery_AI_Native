const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { insertSeedData } = require("./seed");
const { SEED_VERSION } = require("./seed-data");

const dataDir = path.join(__dirname, "../../data");
const dbPath = path.join(dataDir, "food_delivery.db");
const schemaPath = path.join(__dirname, "schema.sql");

let db;
let transactionDepth = 0;

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

function normalizeRow(row) {
  if (!row) {
    return row;
  }

  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      typeof value === "bigint" ? Number(value) : value,
    ])
  );
}

function openDb() {
  db = new DatabaseSync(dbPath, {
    enableForeignKeyConstraints: true,
    timeout: 5000,
  });
}

function closeDb() {
  if (db?.isOpen) {
    db.close();
  }
}

function recreateDbFile() {
  closeDb();
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
  openDb();
}

function runSchema() {
  const schema = fs.readFileSync(schemaPath, "utf8");
  db.exec(schema);
}

function query(sql, params = []) {
  const statement = db.prepare(sql);
  return statement.all(...params).map(normalizeRow);
}

function get(sql, params = []) {
  const statement = db.prepare(sql);
  return normalizeRow(statement.get(...params)) || null;
}

function run(sql, params = []) {
  const statement = db.prepare(sql);
  const result = statement.run(...params);
  return {
    lastInsertRowid:
      typeof result.lastInsertRowid === "bigint"
        ? Number(result.lastInsertRowid)
        : result.lastInsertRowid || 0,
    changes:
      typeof result.changes === "bigint" ? Number(result.changes) : result.changes || 0,
  };
}

function withTransaction(callback) {
  transactionDepth += 1;
  db.exec("BEGIN TRANSACTION");
  try {
    const result = callback();
    db.exec("COMMIT");
    transactionDepth -= 1;
    return result;
  } catch (error) {
    transactionDepth -= 1;
    try {
      db.exec("ROLLBACK");
    } catch (_rollbackError) {
      // Ignore rollback failures when SQLite already ended the transaction.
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
  recreateDbFile();
  runSchema();
  insertSeedData({ run, get, withTransaction });
}

async function initDb() {
  if (!db?.isOpen) {
    openDb();
  }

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
