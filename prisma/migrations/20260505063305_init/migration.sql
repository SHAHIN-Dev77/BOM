-- CreateTable
CREATE TABLE "BomMaster" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modelName" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "doorProfile" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Part" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "declaredHead" TEXT NOT NULL,
    "partName" TEXT NOT NULL,
    "segmentName" TEXT,
    "recipeDimension" TEXT,
    "bomMasterId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Part_bomMasterId_fkey" FOREIGN KEY ("bomMasterId") REFERENCES "BomMaster" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RawMaterial" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sl" TEXT,
    "qty" REAL,
    "consumption" REAL,
    "total" REAL,
    "rmConsumptionBom" REAL,
    "allowancePercent" REAL,
    "rmConsumptionOracle" REAL,
    "uom" TEXT,
    "sfgCode" TEXT,
    "itemCode" TEXT,
    "rawMaterialName" TEXT,
    "partId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RawMaterial_partId_fkey" FOREIGN KEY ("partId") REFERENCES "Part" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BomMaster_modelName_version_doorProfile_key" ON "BomMaster"("modelName", "version", "doorProfile");
