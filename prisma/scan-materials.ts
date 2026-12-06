/**
 * Read-only audit of stored study materials.
 *
 * Lists rows whose declared fileType is not on the allowlist, or whose real
 * bytes do not match the declared type, so they can be reviewed by hand.
 * Nothing is deleted or modified.
 *
 *   npx tsx prisma/scan-materials.ts
 */
import { PrismaClient } from "@prisma/client";

import {
  ALLOWED_STUDY_MATERIAL_TYPES,
  decodeStudyMaterialFile,
  isAllowedStudyMaterialType,
  sniffStudyMaterialType,
} from "../src/lib/study-material-files";

const prisma = new PrismaClient();

async function main() {
  console.log(
    `Allowed types: ${ALLOWED_STUDY_MATERIAL_TYPES.join(", ")}`,
  );

  const rows = await prisma.studyMaterial.findMany({
    select: {
      id: true,
      title: true,
      fileType: true,
      fileData: true,
      userId: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  let flagged = 0;

  for (const row of rows) {
    const reasons: string[] = [];

    if (!isAllowedStudyMaterialType(row.fileType)) {
      reasons.push(`declared type "${row.fileType}" is not allowed`);
    }

    const decoded = decodeStudyMaterialFile(row.fileData, row.fileType);
    if (!decoded) {
      reasons.push("payload is not decodable base64");
    } else {
      const sniffed = sniffStudyMaterialType(decoded.bytes);
      if (!sniffed) {
        reasons.push("magic bytes match no allowed type");
      } else if (sniffed !== row.fileType.toLowerCase()) {
        reasons.push(`bytes look like "${sniffed}"`);
      }
    }

    if (reasons.length > 0) {
      flagged += 1;
      console.log(
        `- ${row.id} | ${row.title} | user ${row.userId} | ${row.createdAt.toISOString()}`,
      );
      for (const reason of reasons) console.log(`    ${reason}`);
    }
  }

  console.log(
    `\n${rows.length} rows scanned, ${flagged} need review. No rows were changed.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
