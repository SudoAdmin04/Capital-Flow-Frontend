import type { StatementDirection, StatementMovementKind } from '~/types/statement-import'

const ISSUE_LABELS: Record<string, string> = {
  // warnings de borrador / códigos de `checks.issues`
  possible_duplicate: 'Posible duplicado de un movimiento ya registrado',
  unresolved_internal_transfer: 'Transferencia interna sin cuenta destino identificada',
  invalid_rule_category: 'Una regla de comercio apunta a una categoría no válida',
  invalid_suggested_category: 'La categoría sugerida no es válida para el tipo',
  missing_category: 'Falta la categoría',
  sub_account_movement: 'Movimiento de subcuenta, cajita o apartado',
  low_confidence: 'Confianza baja al leer esta fila del documento',
  invalid_rule_debt: 'Una regla de comercio apunta a una deuda no válida',
  debt_auto_matched: 'Deuda vinculada automáticamente',
  balance_mismatch: 'Los saldos del periodo no cuadran',
  no_movements: 'El documento no tiene movimientos legibles',

  // rechazos
  invalid_date: 'Fecha inválida',
  non_positive_amount: 'Monto inválido (debe ser mayor a 0)',
  sub_account_skipped: 'Movimiento de subcuenta omitido',
  duplicate_in_statement: 'Fila repetida dentro del mismo estado de cuenta',

  // validaciones de confirmación
  invalid_account: 'Cuenta origen inválida',
  missing_destination_account: 'Falta la cuenta destino',
  same_account_transfer: 'La cuenta destino debe ser distinta a la origen',
  invalid_destination_account: 'Cuenta destino inválida',
  invalid_category: 'Categoría inválida o inactiva',
  category_kind_mismatch: 'La categoría no corresponde al tipo de movimiento',
  invalid_debt: 'Deuda inválida',
  amount_out_of_range: 'Monto fuera del rango permitido',
  missing_concept: 'Falta el concepto',
}

/** Traduce un código del backend a texto legible (es-MX). */
export function statementIssueLabel(code: string): string {
  return ISSUE_LABELS[code] ?? code.replace(/_/g, ' ')
}

const KIND_LABELS: Record<StatementMovementKind, string> = {
  PAYMENT_OR_PURCHASE: 'Pago o compra',
  TRANSFER_INTERNAL: 'Transferencia interna',
  TRANSFER_EXTERNAL: 'Transferencia externa',
  INTEREST_OR_YIELD: 'Interés o rendimiento',
  FEE_OR_TAX: 'Comisión o impuesto',
  CARD_PAYMENT: 'Pago de tarjeta',
  OTHER: 'Otro',
}

export function statementKindLabel(kind: StatementMovementKind | null | undefined): string {
  return kind ? KIND_LABELS[kind] ?? 'Otro' : 'Sin clasificar'
}

export function statementDirectionLabel(direction: StatementDirection): string {
  return direction === 'IN' ? 'Entrada' : 'Salida'
}

/** Movimientos que suelen ser traspasos entre cuentas propias o pagos de tarjeta. */
export function isInternalMovement(kind: StatementMovementKind | null | undefined): boolean {
  return kind === 'TRANSFER_INTERNAL' || kind === 'CARD_PAYMENT'
}
