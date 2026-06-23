import { z } from 'zod';
import { FlowValidationError } from '../errors.js';

const manifestSchema = z.strictObject({
  title: z.string().min(1),
  project: z.string().min(1).optional(),
  inputDir: z.string().min(1).optional(),
  chapters: z
    .array(
      z.strictObject({
        run: z.string().min(1),
        title: z.string().min(1).optional(),
      }),
    )
    .min(1),
});

export type Manifest = z.infer<typeof manifestSchema>;

/** 純解析：JSON 文字 → 已驗證的 Manifest。 */
export function parseManifest(jsonText: string, sourcePath?: string): Manifest {
  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch (err) {
    throw new FlowValidationError(
      `${sourcePath ?? 'manifest'} 不是合法 JSON：${(err as Error).message}`,
    );
  }
  const result = manifestSchema.safeParse(data);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `${i.path.join('.') || 'manifest'}: ${i.message}`);
    throw new FlowValidationError(`manifest 驗證失敗：\n  - ${lines.join('\n  - ')}`);
  }
  return result.data;
}
