export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack' }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Team = 'north' | 'south'

/** 演算时记录下来的补植结论，供草案和交底冻结使用。 */
export type PlanOutcome = { winnerId?: string; winnerName?: string; covered: string[] }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; outcome: PlanOutcome }
export type Snapshot = {
  id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]
  inputIds: string[]; outcome?: PlanOutcome; result: Result
}

/** 班长排好、尚未交底的补植草案。 */
export type Draft = {
  id: string; team: Team; at: string; scenario: string; parameters: Parameters; runId: string
  inputIds: string[]; candidateId: string; candidateName: string; candidate: Item
  covered: string[]; status: 'open' | 'submitted'; runResult: Result
}

/** 交底时占住候选点的凭据，同时按当时的资料充当别班供粉株。 */
export type Claim = {
  candidateId: string; candidateName: string; team: Team; draftId: string; at: string; item: Item
}

export type HandoffStatus = 'submitted' | 'signed'
export type Handoff = {
  id: string; runId: string; draftId: string; at: string; note: string; team: Team
  candidateId: string; candidateName: string; covered: string[]; status: HandoffStatus
  signedAt?: string; frozen: Snapshot
}

export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; drafts: Draft[]; claims: Claim[]; role: Role }
