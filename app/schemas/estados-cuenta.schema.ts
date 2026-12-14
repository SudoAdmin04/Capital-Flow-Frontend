import { z } from 'zod'
import { tiposMovimiento } from '~/schemas/transacciones.schema'

/**
 * Validación cliente de un borrador de importación. Replica los límites de
 * `StatementDraftOverrideDto` / `CreateTransactionDto` del backend para no
 * enviar un commit que falle por class-validator.
 */

export const MAX_IMPORT_AMOUNT = 999_999_999
export const MAX_CONCEPT = 160
export const MAX_REFERENCE = 60
export const MAX_DESCRIPTION = 2000

const uuidRequerido = z.string().uuid('Selecciona una opción válida')

const uuidOpcional = z.preprocess(
  v => (v === '' || v === null ? undefined : v),
  z.string().uuid('UUID inválido').optional(),
)

const textoOpcional = (max: number, mensaje: string) => z.preprocess(
  v => (v === '' || v === null ? undefined : v),
  z.string().trim().max(max, mensaje).optional(),
)

const fechaContable = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato YYYY-MM-DD')

const monto = z.coerce
  .number({ error: 'Monto inválido' })
  .positive('Debe ser mayor a 0')
  .max(MAX_IMPORT_AMOUNT, 'Monto fuera del rango permitido')
  .refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Máximo 2 decimales')

/** Reglas de dominio de `type` compartidas con transacciones. */
export function reglasPorTipo(
  data: { type?: string, accountId?: string, destinationAccountId?: string, categoryId?: string },
  ctx: z.RefinementCtx,
) {
  if (data.type === 'transfer') {
    if (!data.destinationAccountId) {
      ctx.addIssue({ code: 'custom', path: ['destinationAccountId'], message: 'Requerida en traspasos' })
    } else if (data.destinationAccountId === data.accountId) {
      ctx.addIssue({ code: 'custom', path: ['destinationAccountId'], message: 'Debe ser distinta a la cuenta del estado de cuenta' })
    }
    return
  }
  if (data.type === 'income' || data.type === 'expense') {
    if (!data.categoryId) {
      ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Requerida en ingresos y egresos' })
    }
  }
}

export const draftSchema = z.object({
  type: z.enum(tiposMovimiento),
  accountId: uuidRequerido,
  destinationAccountId: uuidOpcional,
  categoryId: uuidOpcional,
  debtId: uuidOpcional,
  amount: monto,
  date: fechaContable,
  concept: z.string().trim().min(1, 'Requerido').max(MAX_CONCEPT, `Máximo ${MAX_CONCEPT} caracteres`),
  reference: textoOpcional(MAX_REFERENCE, `Máximo ${MAX_REFERENCE} caracteres`),
  description: textoOpcional(MAX_DESCRIPTION, `Máximo ${MAX_DESCRIPTION} caracteres`),
}).superRefine(reglasPorTipo)

export type DraftForm = z.output<typeof draftSchema>

/** Devuelve `{ campo: mensaje }` para pintar errores por fila. */
export function validateDraft(input: unknown): Record<string, string> {
  const result = draftSchema.safeParse(input)
  if (result.success) return {}
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '_')
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}
