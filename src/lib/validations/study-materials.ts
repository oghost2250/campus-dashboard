import { z } from "zod";

import { ALLOWED_STUDY_MATERIAL_TYPES } from "@/lib/study-material-files";

export const studyMaterialFileTypeSchema = z.enum(
  [...ALLOWED_STUDY_MATERIAL_TYPES] as [
    (typeof ALLOWED_STUDY_MATERIAL_TYPES)[number],
    ...(typeof ALLOWED_STUDY_MATERIAL_TYPES)[number][],
  ],
);

export const studyMaterialCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  course: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60),
  privacy: z.enum(["private", "public"]).default("private"),
  fileData: z.string().min(1),
  fileType: studyMaterialFileTypeSchema,
});

export type StudyMaterialCreateInput = z.infer<typeof studyMaterialCreateSchema>;
