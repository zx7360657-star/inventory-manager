import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.

// ==================== 團隊管理 ====================

import { and } from "drizzle-orm";
import {
  teams,
  teamMembers,
  inventoryItems,
  operationLogs,
  categories,
  units,
} from "../drizzle/schema";

export async function createTeam(data: {
  name: string;
  description?: string | null;
  ownerId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(teams).values(data);
}

export async function getUserTeams(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      ownerId: teams.ownerId,
      role: teamMembers.role,
      createdAt: teams.createdAt,
    })
    .from(teams)
    .innerJoin(teamMembers, eq(teams.id, teamMembers.teamId))
    .where(eq(teamMembers.userId, userId));
}

export async function getTeamById(teamId: number) {
  const db = await getDb();
  if (!db) return null;

  const result = await db.select().from(teams).where(eq(teams.id, teamId));
  return result[0] || null;
}

// ==================== 團隊成員管理 ====================

export async function addTeamMember(data: {
  teamId: number;
  userId: number;
  role: "viewer" | "editor" | "admin";
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(teamMembers).values(data);
}

export async function getTeamMembers(teamId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      name: users.name,
      email: users.email,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
    })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(eq(teamMembers.teamId, teamId));
}

export async function checkTeamAccess(teamId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;

  const result = await db
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));

  return result.length > 0;
}

export async function checkTeamEditAccess(teamId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;

  const result = await db
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));

  if (result.length === 0) return false;
  return result[0].role === "editor" || result[0].role === "admin";
}

// ==================== 庫存商品管理 ====================

export async function getTeamInventoryItems(teamId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(inventoryItems).where(eq(inventoryItems.teamId, teamId));
}

export async function createInventoryItem(data: {
  id: string;
  teamId: number;
  name: string;
  category?: string | null;
  notes?: string | null;
  specs: string;
  createdBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(inventoryItems).values(data);
}

export async function updateInventoryItem(
  itemId: string,
  data: Partial<{
    name: string;
    category: string | null;
    notes: string | null;
    specs: string;
    version: number;
  }>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(inventoryItems).set(data).where(eq(inventoryItems.id, itemId));
}

export async function deleteInventoryItem(itemId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(inventoryItems).where(eq(inventoryItems.id, itemId));
}

// ==================== 操作日誌 ====================

export async function createOperationLog(data: {
  id: string;
  teamId: number;
  itemId: string;
  itemName: string;
  specId?: string | null;
  specName?: string | null;
  operationType: "in" | "out" | "adjust";
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  notes?: string | null;
  performedBy: number;
  performedByName?: string | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(operationLogs).values(data);
}

export async function getTeamOperationLogs(teamId: number, limit: number = 100) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(operationLogs)
    .where(eq(operationLogs.teamId, teamId))
    .limit(limit);
}

// ==================== 分類管理 ====================

export async function getTeamCategories(teamId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(categories).where(eq(categories.teamId, teamId));
}

export async function createCategory(data: {
  teamId: number;
  name: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(categories).values(data);
}

// ==================== 單位管理 ====================

export async function getTeamUnits(teamId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(units).where(eq(units.teamId, teamId));
}

export async function createUnit(data: { teamId: number; name: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(units).values(data);
}
