import { z } from "zod";

const dateStringSchema = z.preprocess(
  (val) =>
    val instanceof Date && !Number.isNaN(val.getTime())
      ? val.toISOString().slice(0, 10)
      : val,
  z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Must be a valid date string (e.g. '2026-12-01')",
    }),
);

const categoryNameRegex = /^[A-Za-z0-9][A-Za-z0-9 .+/&-]*$/;

export const articleFrontmatterSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(140, "Title must be 140 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(320, "Description must be 320 characters or fewer"),
  date: dateStringSchema,
  updated: dateStringSchema.optional(),
  author: z.string().trim().min(1).default("Sanjay Kumar"),
  category: z
    .string()
    .trim()
    .min(1, "Category is required")
    .max(60, "Category must be 60 characters or fewer")
    .regex(
      categoryNameRegex,
      "Category must start with a letter or number and use valid topic characters",
    ),
  subcategory: z
    .string()
    .trim()
    .min(1, "Subcategory must be at least 1 character")
    .max(60, "Subcategory must be 60 characters or fewer")
    .regex(
      categoryNameRegex,
      "Subcategory must start with a letter or number and use valid topic characters",
    )
    .optional(),
  tags: z
    .array(z.string().trim().min(1))
    .min(1, "At least one tag is required")
    .max(10, "Maximum 10 tags allowed"),
  featured: z.boolean().default(false),
  readingTime: z.union([z.literal("auto"), z.number().positive(), z.string()]).default("auto"),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Custom slug must be lowercase kebab-case")
    .optional(),
  canonicalUrl: z.string().url("canonicalUrl must be a valid URL").optional(),
  series: z
    .object({
      name: z.string().trim().min(2, "Series name is required"),
      part: z.number().int().positive("Series part must be a positive integer"),
    })
    .optional(),
  faq: z
    .array(
      z.object({
        question: z.string().trim().min(5, "FAQ question is required"),
        answer: z.string().trim().min(5, "FAQ answer is required"),
      }),
    )
    .optional(),
});

export type ValidatedFrontmatter = z.infer<typeof articleFrontmatterSchema>;

export const authorProfileSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  role: z.string().trim().min(1),
  bio: z.string().trim().min(1),
  avatar: z.string().trim().optional(),
  twitter: z.string().trim().optional(),
  github: z.string().trim().optional(),
  website: z.string().trim().optional(),
});

export function formatFrontmatterErrors(fileName: string, error: z.ZodError): string {
  const details = error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "frontmatter";
      return `  - ${path}: ${issue.message}`;
    })
    .join("\n");

  return `Malformed Markdown frontmatter in "${fileName}":\n${details}`;
}
