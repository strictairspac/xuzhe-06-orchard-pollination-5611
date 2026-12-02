import { evaluate } from '../domain/analysis'
import type { Claim, Item, Parameters, Snapshot } from './types'

export function createSnapshot(items: Item[], values: Parameters, scenario: string, claims: Claim[] = []): Snapshot {
  const inputs = items.map(item => item.name + ' · ' + item.id)
  const parameters = { ...values }
  const result = evaluate(items, parameters, claims)
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    scenario, parameters, inputs,
    inputIds: items.map(item => item.id),
    outcome: result.outcome,
    result,
  }
}
