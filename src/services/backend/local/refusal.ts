/** Refusals, for whatever stands behind the interface. No device code, so it runs anywhere. */
import type { BackendError, Field, FieldReason, NotAllowedReason } from '../types';

/** Thrown inside an operation to end it with a typed error. */
export class Refusal extends Error {
  constructor(readonly error: BackendError) {
    super(error.kind);
  }
}

export const notFound = () => new Refusal({ kind: 'not-found' });
export const notAllowed = (reason: NotAllowedReason) => new Refusal({ kind: 'not-allowed', reason });
export const invalid = (field: Field, reason: FieldReason) =>
  new Refusal({ kind: 'invalid', fields: { [field]: reason } });

/** Unwrap a checked field, or refuse with its reason. */
export function need<T>(
  field: Field,
  checked: { ok: true; value: T } | { ok: false; reason: FieldReason },
): T {
  if (!checked.ok) throw invalid(field, checked.reason);
  return checked.value;
}
