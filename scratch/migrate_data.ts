/**
 * Migration Script: SQLite -> PostgreSQL
 * Run: npx tsx scratch/migrate_data.ts
 */

import "dotenv/config";
import Database from "better-sqlite3";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg_pkg from "pg";
import path from "path";

const { Pool } = pg_pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);

const sqlite = new Database(path.join(process.cwd(), "prisma", "dev.db"), {
  readonly: true,
});
const pg = new PrismaClient({ adapter } as any);

function all(table: string) {
  return sqlite.prepare(`SELECT * FROM "${table}"`).all() as any[];
}

async function main() {
  console.log("🚀 Starting migration from SQLite → PostgreSQL...\n");

  // 1. Users
  const users = all("User");
  console.log(`📦 Migrating ${users.length} User(s)...`);
  for (const u of users) {
    await pg.user.upsert({
      where: { hrmsId: u.hrmsId },
      update: {},
      create: {
        id: u.id,
        name: u.name,
        hrmsId: u.hrmsId,
        password: u.password,
        role: u.role ?? "USER",
        allowedSeries: u.allowedSeries ?? "",
        createdAt: new Date(u.createdAt),
        updatedAt: new Date(u.updatedAt),
      },
    });
  }
  console.log(`  ✅ Users done.\n`);

  // 2. SeriesMaster
  const series = all("SeriesMaster");
  console.log(`📦 Migrating ${series.length} SeriesMaster(s)...`);
  for (const s of series) {
    await pg.seriesMaster.upsert({
      where: { name: s.name },
      update: {},
      create: {
        name: s.name,
        createdAt: new Date(s.createdAt),
      },
    });
  }
  console.log(`  ✅ SeriesMaster done.\n`);

  // 3. RawMaterialMaster
  const rmMasters = all("RawMaterialMaster");
  console.log(`📦 Migrating ${rmMasters.length} RawMaterialMaster(s)...`);
  for (const r of rmMasters) {
    await pg.rawMaterialMaster.upsert({
      where: { itemCode: r.itemCode },
      update: {},
      create: {
        id: r.id,
        itemCode: r.itemCode,
        name: r.name,
        uom: r.uom,
        createdAt: new Date(r.createdAt),
        updatedAt: new Date(r.updatedAt),
      },
    });
  }
  console.log(`  ✅ RawMaterialMaster done.\n`);

  // 4. BomMaster
  const boms = all("BomMaster");
  console.log(`📦 Migrating ${boms.length} BomMaster(s)...`);
  for (const b of boms) {
    await pg.bomMaster.upsert({
      where: { id: b.id },
      update: {},
      create: {
        id: b.id,
        modelName: b.modelName,
        version: b.version,
        series: b.series ?? null,
        doorProfile: b.doorProfile ?? null,
        topPanel: b.topPanel ?? null,
        category: b.category ?? "MASTER",
        updatedById: b.updatedById ?? null,
        createdAt: new Date(b.createdAt),
        updatedAt: new Date(b.updatedAt),
      },
    });
  }
  console.log(`  ✅ BomMaster done.\n`);

  // 5. Sfg
  const sfgs = all("Sfg");
  console.log(`📦 Migrating ${sfgs.length} Sfg(s)...`);
  for (const s of sfgs) {
    await pg.sfg.upsert({
      where: { sfgCode: s.sfgCode },
      update: {},
      create: {
        id: s.id,
        sfgCode: s.sfgCode,
        recipeName: s.recipeName,
        series: s.series ?? null,
        version: s.version ?? null,
        isActive: s.isActive === 1 || s.isActive === true,
        updatedById: s.updatedById ?? null,
        createdAt: new Date(s.createdAt),
        updatedAt: new Date(s.updatedAt),
      },
    });
  }
  console.log(`  ✅ Sfg done.\n`);

  // 6. SfgItem
  const sfgItems = all("SfgItem");
  console.log(`📦 Migrating ${sfgItems.length} SfgItem(s)...`);
  for (const si of sfgItems) {
    const exists = await pg.sfgItem.findUnique({ where: { id: si.id } });
    if (!exists) {
      await pg.sfgItem.create({
        data: {
          id: si.id,
          sfgId: si.sfgId,
          itemCode: si.itemCode,
          rawMaterialName: si.rawMaterialName,
          uom: si.uom,
          recipe: si.recipe,
          allowance: si.allowance,
        },
      });
    }
  }
  console.log(`  ✅ SfgItem done.\n`);

  // 7. Part
  const parts = all("Part");
  console.log(`📦 Migrating ${parts.length} Part(s)...`);
  for (const p of parts) {
    const exists = await pg.part.findUnique({ where: { id: p.id } });
    if (!exists) {
      await pg.part.create({
        data: {
          id: p.id,
          declaredHead: p.declaredHead,
          partName: p.partName,
          series: p.series ?? null,
          segmentName: p.segmentName ?? null,
          recipeDimension: p.recipeDimension ?? null,
          sfgCode: p.sfgCode ?? null,
          bomMasterId: p.bomMasterId ?? null,
          addedById: p.addedById ?? null,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        },
      });
    }
  }
  console.log(`  ✅ Part done.\n`);

  // 8. RawMaterial
  const rms = all("RawMaterial");
  console.log(`📦 Migrating ${rms.length} RawMaterial(s)...`);
  for (const r of rms) {
    const exists = await pg.rawMaterial.findUnique({ where: { id: r.id } });
    if (!exists) {
      await pg.rawMaterial.create({
        data: {
          id: r.id,
          sl: r.sl ?? null,
          qty: r.qty ?? null,
          consumption: r.consumption ?? null,
          total: r.total ?? null,
          recipe: r.recipe ?? null,
          rmConsumptionBom: r.rmConsumptionBom ?? null,
          allowancePercent: r.allowancePercent ?? null,
          rmConsumptionOracle: r.rmConsumptionOracle ?? null,
          uom: r.uom ?? null,
          sfgCode: r.sfgCode ?? null,
          itemCode: r.itemCode ?? null,
          rawMaterialName: r.rawMaterialName ?? null,
          partId: r.partId,
          createdAt: new Date(r.createdAt),
          updatedAt: new Date(r.updatedAt),
        },
      });
    }
  }
  console.log(`  ✅ RawMaterial done.\n`);

  // BomMaster self-relation (parentBoms / childBoms) via _BomHierarchy
  try {
    const hierarchy = sqlite
      .prepare(`SELECT * FROM "_BomHierarchy"`)
      .all() as any[];
    if (hierarchy.length > 0) {
      console.log(`📦 Migrating ${hierarchy.length} BomMaster hierarchy relation(s)...`);
      for (const h of hierarchy) {
        const parent = await pg.bomMaster.findUnique({ where: { id: h.A } });
        const child = await pg.bomMaster.findUnique({ where: { id: h.B } });
        if (parent && child) {
          await pg.bomMaster.update({
            where: { id: h.A },
            data: { childBoms: { connect: { id: h.B } } },
          });
        }
      }
      console.log(`  ✅ BomMaster hierarchy done.\n`);
    }
  } catch {
    console.log(`  ⚠️  No BomHierarchy table found, skipping.\n`);
  }

  console.log("🎉 Migration complete! All data has been moved to PostgreSQL.");
}

main()
  .catch((e) => {
    console.error("❌ Migration failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await pg.$disconnect();
    sqlite.close();
  });
