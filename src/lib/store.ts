import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";

export type UserRecord = {
  id: number;
  name: string;
  email: string;
};

export type CategoryRecord = {
  id: number;
  name: string;
  createdAt: string;
};

export type ProductRecord = {
  id: number;
  name: string;
  sku: string;
  categoryId: number;
  categoryName: string;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  lowStock: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MovementRecord = {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  categoryName: string;
  userName: string | null;
  type: "in" | "out";
  quantity: number;
  reason: string;
  createdAt: string;
};

export type AuditLogRecord = {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  entityName: string | null;
  details: string;
  userName: string | null;
  createdAt: string;
};

export type SummaryRecord = {
  totalProducts: number;
  totalStockValue: number;
  lowStockCount: number;
  categoryCount: number;
  categoryDistribution: Array<{ categoryName: string; quantity: number; value: number }>;
};

export type ProductFilters = {
  search?: string | null;
  categoryId?: string | null;
  status?: "all" | "in-stock" | "low-stock" | "out-of-stock";
};

type DatabaseHandle = DatabaseSync;

let dbInstance: DatabaseHandle | null = null;

function toPlain<T extends Record<string, unknown>>(row: T): T {
  return { ...row };
}

function getDatabasePath() {
  const directory = path.join(process.cwd(), "data");
  fs.mkdirSync(directory, { recursive: true });
  return path.join(directory, "inventory.db");
}

function getDb() {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(getDatabasePath());
    dbInstance.exec("PRAGMA foreign_keys = ON");
    initializeSchema(dbInstance);
    seedDatabase(dbInstance);
  }

  return dbInstance;
}

function initializeSchema(db: DatabaseHandle) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT NOT NULL UNIQUE,
      categoryId INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      lowStockThreshold INTEGER NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      productId INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      userId INTEGER REFERENCES users(id) ON DELETE SET NULL,
      type TEXT NOT NULL CHECK (type IN ('in', 'out')),
      quantity INTEGER NOT NULL,
      reason TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entityType TEXT NOT NULL,
      entityId INTEGER,
      entityName TEXT,
      details TEXT NOT NULL,
      userId INTEGER REFERENCES users(id) ON DELETE SET NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function seedDatabase(db: DatabaseHandle) {
  const userCountRow = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number } | undefined;
  if ((userCountRow?.count ?? 0) === 0) {
    const passwordHash = bcrypt.hashSync("Admin123!", 10);
    db.prepare("INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)").run(
      "Demo Admin",
      "admin@inventory.local",
      passwordHash
    );
  }

  const categoryCountRow = db.prepare("SELECT COUNT(*) AS count FROM categories").get() as
    | { count: number }
    | undefined;

  if ((categoryCountRow?.count ?? 0) === 0) {
    const insertCategory = db.prepare("INSERT INTO categories (name) VALUES (?)");
    for (const category of [
      "Electronics",
      "Office Supplies",
      "Hardware",
      "Consumables",
      "Safety",
      "Packaging",
      "Cleaning",
    ]) {
      insertCategory.run(category);
    }
  }

  const productCountRow = db.prepare("SELECT COUNT(*) AS count FROM products").get() as { count: number } | undefined;
  if ((productCountRow?.count ?? 0) === 0) {
    const categoryRows = db.prepare("SELECT id, name FROM categories").all() as Array<{ id: number; name: string }>;
    const categoryMap = new Map(categoryRows.map((row) => [row.name, row.id]));
    const now = new Date().toISOString();
    const insertProduct = db.prepare(
      "INSERT INTO products (name, sku, categoryId, price, quantity, lowStockThreshold, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );

    const seedProducts = [
      ["Handheld Barcode Scanner", "SCN-1001", "Electronics", 249.99, 18, 8],
      ["Label Printer", "PRN-1002", "Electronics", 189.5, 11, 6],
      ["A4 Copy Paper Pack", "OFF-2001", "Office Supplies", 12.75, 32, 15],
      ["Receipt Paper Rolls", "OFF-2002", "Office Supplies", 1.75, 4, 12],
      ["Steel Storage Rack", "HWD-3001", "Hardware", 119.0, 7, 5],
      ["Pallet Jack", "HWD-3002", "Hardware", 410.0, 3, 2],
      ["Nitrile Gloves Box", "SFT-4001", "Safety", 8.9, 9, 8],
      ["High-Vis Vest", "SFT-4002", "Safety", 14.5, 21, 10],
      ["Packing Tape", "PAC-5001", "Packaging", 3.5, 26, 10],
      ["Bubble Wrap Roll", "PAC-5002", "Packaging", 18.25, 6, 6],
      ["Floor Cleaner", "CLN-6001", "Cleaning", 9.75, 14, 8],
      ["Microfiber Cloth Pack", "CLN-6002", "Cleaning", 6.4, 5, 10],
    ] as const;

    for (const [name, sku, categoryName, price, quantity, threshold] of seedProducts) {
      const categoryId = categoryMap.get(categoryName);
      if (!categoryId) {
        continue;
      }

      insertProduct.run(name, sku, categoryId, price, quantity, threshold, now, now);
    }

    const seededUser = db.prepare("SELECT id FROM users ORDER BY id ASC LIMIT 1").get() as
      | { id: number }
      | undefined;
    const productRows = db.prepare("SELECT id, name FROM products").all() as Array<{ id: number; name: string }>;
    const productMap = new Map(productRows.map((row) => [row.name, row.id]));
    const insertMovement = db.prepare(
      "INSERT INTO stock_movements (productId, userId, type, quantity, reason, createdAt) VALUES (?, ?, ?, ?, ?, ?)"
    );

    if (seededUser) {
      const movementSeeds = [
        ["Label Printer", "in", 2, "Received replacement printers from supplier"],
        ["Receipt Paper Rolls", "out", 8, "Issued paper rolls for weekend orders"],
        ["Steel Storage Rack", "in", 1, "Warehouse expansion delivery"],
        ["Nitrile Gloves Box", "out", 4, "Allocated PPE to receiving team"],
        ["Packing Tape", "in", 12, "Bulk stock received for packing station"],
      ] as const;

      for (const [productName, type, quantity, reason] of movementSeeds) {
        const productId = productMap.get(productName);
        if (!productId) {
          continue;
        }

        insertMovement.run(productId, seededUser.id, type, quantity, reason, now);
      }
    }
  }
}

function toProduct(row: {
  id: number;
  name: string;
  sku: string;
  categoryId: number;
  categoryName: string;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
}): ProductRecord {
  return {
    ...row,
    lowStock: row.quantity > 0 && row.quantity <= row.lowStockThreshold,
  };
}

function fetchProductRow(id: number) {
  return getDb()
    .prepare(
      `
      SELECT
        p.id,
        p.name,
        p.sku,
        p.categoryId,
        c.name AS categoryName,
        p.price,
        p.quantity,
        p.lowStockThreshold,
        p.createdAt,
        p.updatedAt
      FROM products p
      JOIN categories c ON c.id = p.categoryId
      WHERE p.id = ?
    `
    )
    .get(id) as Parameters<typeof toProduct>[0] | undefined;
}

function logAuditEntry(input: {
  action: string;
  entityType: string;
  entityId?: number | null;
  entityName?: string | null;
  details: string;
  userId?: number | null;
}) {
  getDb()
    .prepare(
      "INSERT INTO audit_logs (action, entityType, entityId, entityName, details, userId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      input.action,
      input.entityType,
      input.entityId ?? null,
      input.entityName ?? null,
      input.details,
      input.userId ?? null,
      new Date().toISOString()
    );
}

export function getUserByEmail(email: string) {
  const user = getDb().prepare(
    "SELECT id, name, email, passwordHash FROM users WHERE lower(email) = lower(?) LIMIT 1"
  ).get(email) as (UserRecord & { passwordHash: string }) | undefined;

  return user ? toPlain(user) : undefined;
}

export function getUserById(id: number) {
  const user = getDb().prepare("SELECT id, name, email FROM users WHERE id = ? LIMIT 1").get(id) as UserRecord | undefined;
  return user ? toPlain(user) : undefined;
}

export function createUser(name: string, email: string, passwordHash: string) {
  const result = getDb().prepare("INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)").run(
    name,
    email,
    passwordHash
  );

  return getUserById(Number(result.lastInsertRowid));
}

export function listCategories() {
  return (getDb().prepare("SELECT id, name, createdAt FROM categories ORDER BY name ASC").all() as CategoryRecord[]).map(
    (row) => toPlain(row)
  );
}

export function createCategory(name: string) {
  const result = getDb().prepare("INSERT INTO categories (name) VALUES (?)").run(name);
  const category = getDb().prepare("SELECT id, name, createdAt FROM categories WHERE id = ?").get(Number(result.lastInsertRowid)) as
    | CategoryRecord
    | undefined;
  if (category) {
    logAuditEntry({
      action: "create",
      entityType: "category",
      entityId: category.id,
      entityName: category.name,
      details: `Created category ${category.name}`,
    });
  }
  return category ? toPlain(category) : undefined;
}

export function updateCategory(id: number, name: string) {
  const existing = getDb().prepare("SELECT id, name FROM categories WHERE id = ?").get(id) as
    | { id: number; name: string }
    | undefined;
  getDb().prepare("UPDATE categories SET name = ? WHERE id = ?").run(name, id);
  const category = getDb().prepare("SELECT id, name, createdAt FROM categories WHERE id = ?").get(id) as
    | CategoryRecord
    | undefined;
  if (category) {
    logAuditEntry({
      action: "update",
      entityType: "category",
      entityId: category.id,
      entityName: category.name,
      details: existing ? `Renamed category from ${existing.name} to ${category.name}` : `Updated category ${category.name}`,
    });
  }
  return category ? toPlain(category) : undefined;
}

export function deleteCategory(id: number) {
  const category = getDb().prepare("SELECT id, name FROM categories WHERE id = ?").get(id) as
    | { id: number; name: string }
    | undefined;
  const usage = getDb().prepare("SELECT COUNT(*) AS count FROM products WHERE categoryId = ?").get(id) as
    | { count: number }
    | undefined;

  if ((usage?.count ?? 0) > 0) {
    throw new Error("Category is in use by one or more products");
  }

  getDb().prepare("DELETE FROM categories WHERE id = ?").run(id);

  if (category) {
    logAuditEntry({
      action: "delete",
      entityType: "category",
      entityId: category.id,
      entityName: category.name,
      details: `Deleted category ${category.name}`,
    });
  }
}

export function listProducts(filters: ProductFilters = {}) {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.search) {
    conditions.push("(p.name LIKE ? OR p.sku LIKE ?)");
    params.push(`%${filters.search}%`, `%${filters.search}%`);
  }

  if (filters.categoryId && filters.categoryId !== "all") {
    conditions.push("p.categoryId = ?");
    params.push(Number(filters.categoryId));
  }

  if (filters.status && filters.status !== "all") {
    if (filters.status === "in-stock") {
      conditions.push("p.quantity > p.lowStockThreshold");
    }

    if (filters.status === "low-stock") {
      conditions.push("p.quantity > 0 AND p.quantity <= p.lowStockThreshold");
    }

    if (filters.status === "out-of-stock") {
      conditions.push("p.quantity = 0");
    }
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = getDb()
    .prepare(
      `
      SELECT
        p.id,
        p.name,
        p.sku,
        p.categoryId,
        c.name AS categoryName,
        p.price,
        p.quantity,
        p.lowStockThreshold,
        p.createdAt,
        p.updatedAt
      FROM products p
      JOIN categories c ON c.id = p.categoryId
      ${whereClause}
      ORDER BY p.updatedAt DESC, p.name ASC
    `
    )
    .all(...params) as Array<Parameters<typeof toProduct>[0]>;

  return rows.map(toProduct);
}

export function createProduct(input: {
  name: string;
  sku: string;
  categoryId: number;
  price: number;
  quantity: number;
  lowStockThreshold: number;
}) {
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      "INSERT INTO products (name, sku, categoryId, price, quantity, lowStockThreshold, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(input.name, input.sku, input.categoryId, input.price, input.quantity, input.lowStockThreshold, now, now);
  const product = fetchProductRow(Number(result.lastInsertRowid));
  if (product) {
    logAuditEntry({
      action: "create",
      entityType: "product",
      entityId: product.id,
      entityName: product.name,
      details: `Created product ${product.name} (${product.sku}) in ${product.categoryName}`,
    });
  }

  return product;
}

export function updateProduct(
  id: number,
  input: {
    name: string;
    sku: string;
    categoryId: number;
    price: number;
    quantity: number;
    lowStockThreshold: number;
  }
) {
  const existing = fetchProductRow(id);
  const now = new Date().toISOString();
  getDb()
    .prepare(
      "UPDATE products SET name = ?, sku = ?, categoryId = ?, price = ?, quantity = ?, lowStockThreshold = ?, updatedAt = ? WHERE id = ?"
    )
    .run(
      input.name,
      input.sku,
      input.categoryId,
      input.price,
      input.quantity,
      input.lowStockThreshold,
      now,
      id
    );
  const product = fetchProductRow(id);
  if (product) {
    logAuditEntry({
      action: "update",
      entityType: "product",
      entityId: product.id,
      entityName: product.name,
      details: existing
        ? `Updated product ${existing.name} (${existing.sku}) to ${product.name} (${product.sku})`
        : `Updated product ${product.name}`,
    });
  }

  return product;
}

export function deleteProduct(id: number) {
  const product = fetchProductRow(id);
  getDb().prepare("DELETE FROM products WHERE id = ?").run(id);

  if (product) {
    logAuditEntry({
      action: "delete",
      entityType: "product",
      entityId: product.id,
      entityName: product.name,
      details: `Deleted product ${product.name} (${product.sku})`,
    });
  }
}

export function adjustStock(input: {
  productId: number;
  userId: number;
  type: "in" | "out";
  quantity: number;
  reason: string;
}) {
  const product = getDb().prepare("SELECT id, quantity FROM products WHERE id = ?").get(input.productId) as
    | { id: number; quantity: number }
    | undefined;

  if (!product) {
    throw new Error("Product not found");
  }

  const nextQuantity = input.type === "in" ? product.quantity + input.quantity : product.quantity - input.quantity;

  if (nextQuantity < 0) {
    throw new Error("Stock out would push quantity below zero");
  }

  const now = new Date().toISOString();
  const db = getDb();
  db.prepare("UPDATE products SET quantity = ?, updatedAt = ? WHERE id = ?").run(nextQuantity, now, input.productId);
  db.prepare(
    "INSERT INTO stock_movements (productId, userId, type, quantity, reason, createdAt) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(input.productId, input.userId, input.type, input.quantity, input.reason, now);

  const refreshed = fetchProductRow(input.productId);
  if (refreshed) {
    logAuditEntry({
      action: input.type === "in" ? "stock-in" : "stock-out",
      entityType: "product",
      entityId: refreshed.id,
      entityName: refreshed.name,
      userId: input.userId,
      details: `${input.type === "in" ? "Added" : "Removed"} ${input.quantity} units for ${refreshed.name}: ${input.reason}`,
    });
  }

  return refreshed;
}

export function listMovements(limit = 50) {
  return (getDb()
    .prepare(
      `
      SELECT
        m.id,
        m.productId,
        p.name AS productName,
        p.sku,
        c.name AS categoryName,
        u.name AS userName,
        m.type,
        m.quantity,
        m.reason,
        m.createdAt
      FROM stock_movements m
      JOIN products p ON p.id = m.productId
      JOIN categories c ON c.id = p.categoryId
      LEFT JOIN users u ON u.id = m.userId
      ORDER BY m.createdAt DESC, m.id DESC
      LIMIT ?
    `
    )
    .all(limit) as MovementRecord[]).map((row) => toPlain(row));
}

export function getSummary(): SummaryRecord {
  const db = getDb();
  const summary = db.prepare(
    `
      SELECT
        COUNT(*) AS totalProducts,
        COALESCE(SUM(price * quantity), 0) AS totalStockValue,
        COALESCE(SUM(CASE WHEN quantity > 0 AND quantity <= lowStockThreshold THEN 1 ELSE 0 END), 0) AS lowStockCount
      FROM products
    `
  ).get() as { totalProducts: number; totalStockValue: number; lowStockCount: number };

  const categoryCount = (db.prepare("SELECT COUNT(*) AS count FROM categories").get() as { count: number }).count;
  const categoryDistribution = (db.prepare(
    `
      SELECT
        c.name AS categoryName,
        COALESCE(SUM(p.quantity), 0) AS quantity,
        COALESCE(SUM(p.quantity * p.price), 0) AS value
      FROM categories c
      LEFT JOIN products p ON p.categoryId = c.id
      GROUP BY c.id
      ORDER BY quantity DESC, c.name ASC
    `
  ).all() as Array<{ categoryName: string; quantity: number; value: number }>).map((row) => toPlain(row));

  return {
    totalProducts: summary.totalProducts,
    totalStockValue: summary.totalStockValue,
    lowStockCount: summary.lowStockCount,
    categoryCount,
    categoryDistribution,
  };
}

export function listAuditLogs(limit = 50) {
  return (getDb()
    .prepare(
      `
      SELECT
        a.id,
        a.action,
        a.entityType,
        a.entityId,
        a.entityName,
        a.details,
        u.name AS userName,
        a.createdAt
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.userId
      ORDER BY a.createdAt DESC, a.id DESC
      LIMIT ?
    `
    )
    .all(limit) as AuditLogRecord[]).map((row) => toPlain(row));
}

export function exportProducts() {
  return listProducts({ status: "all" });
}

export function getProductById(id: number) {
  return fetchProductRow(id);
}

export function ensureDatabaseReady() {
  getDb();
}
