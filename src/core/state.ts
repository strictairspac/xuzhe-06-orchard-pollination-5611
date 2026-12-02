import { coverageWithCandidate, splitClaims } from '../domain/analysis'
import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, storageKey, writeState } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import { meta } from './workspace'
import type { Claim, Draft, Handoff, Item, Parameters, Role, State, Team } from './types'

const roleKey = meta.slug + ':role'
const teamKey = meta.slug + ':team'
const validRoles: Role[] = ['operator', 'reviewer', 'reader']
const validTeams: Team[] = ['north', 'south']

function sessionRead(key: string) {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function sessionWrite(key: string, value: string) {
  try { sessionStorage.setItem(key, value) } catch { /* 本地会话不可写时仅保留内存状态 */ }
}

function readRole(fallback: Role): Role {
  const value = sessionRead(roleKey) as Role | null
  return value && validRoles.includes(value) ? value : fallback
}

function readTeam(fallback: Team): Team {
  const value = sessionRead(teamKey) as Team | null
  return value && validTeams.includes(value) ? value : fallback
}

function seedState(): State {
  const stored = readState()
  const fallback = stored ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], drafts: [], claims: [], role: 'operator' as Role }
  return { ...fallback, role: readRole(fallback.role) }
}

const lockName = meta.slug + ':submit-lock'

/** 跨页签串行化交底与签发，避免两班同时提交时互相覆盖。 */
function withLock<T>(task: () => T): Promise<T> {
  const locks = (navigator as Navigator & { locks?: { request: (name: string, task: () => T | Promise<T>) => Promise<T> } }).locks
  if (locks) return locks.request(lockName, () => task())
  return Promise.resolve(task())
}

export function createWorkspace() {
  let current: State = seedState()
  let team: Team = readTeam('north')
  const observers = new Set<() => void>()

  function notify() {
    for (const refresh of observers) refresh()
  }

  /** 读取浏览器里最新的共享状态，保留本页签自己的身份与班组。 */
  function syncFromStorage() {
    const stored = readState()
    if (stored) current = { ...stored, role: current.role }
  }

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      notify()
    }
    return error
  }

  function claimOf(candidateId: string, state: State = current) {
    return state.claims.find(claim => claim.candidateId === candidateId)
  }

  function teamLabel(value: Team) {
    return value === 'north' ? '北班' : '南班'
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
      if (event.key !== storageKey) return
      syncFromStorage()
      notify()
    })
  }

  return {
    state: () => current,
    team: () => team,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) {
      if (!validRoles.includes(role)) return ''
      sessionWrite(roleKey, role)
      current = { ...current, role }
      notify()
      return ''
    },
    setTeam(next: Team) {
      if (!validTeams.includes(next)) return
      team = next
      sessionWrite(teamKey, next)
      notify()
    },
    save(source: Item) {
      syncFromStorage()
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      syncFromStorage()
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      syncFromStorage()
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run = createSnapshot(items, parameters, scenario, current.claims)
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    createDraft(runId: string, candidateId: string) {
      syncFromStorage()
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const run = current.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在，请重新演算。'
      const candidate = current.items.find(item => item.id === candidateId)
      if (!candidate || candidate.values.role !== '候选试种') return '请选择一个候选试种点。'
      if (!run.inputIds.includes(candidate.id)) return '该候选点不在这次演算的输入中。'
      const taken = claimOf(candidate.id)
      if (taken) return `候选点「${candidate.name}」已由${teamLabel(taken.team)}交底，不能重复占用。`
      const covered = coverageWithCandidate(current.items, run.parameters, current.claims, candidate)
      const existing = current.drafts.find(draft => draft.team === team && draft.status === 'open')
      const draft: Draft = {
        id: existing?.id ?? crypto.randomUUID(), team, at: new Date().toISOString(),
        scenario: run.scenario, parameters: { ...run.parameters }, runId: run.id,
        inputIds: [...run.inputIds], candidateId, candidateName: candidate.name,
        candidate: { ...candidate, values: { ...candidate.values } }, covered, status: 'open',
        runResult: run.result,
      }
      const drafts = existing
        ? current.drafts.map(row => row.id === existing.id ? draft : row)
        : [draft, ...current.drafts]
      return commit({ ...current, drafts })
    },
    retargetDraft(id: string, candidateId: string) {
      syncFromStorage()
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const draft = current.drafts.find(row => row.id === id)
      if (!draft) return '这份草案已经不存在。'
      if (draft.status !== 'open') return '已交底的草案不能再改候选点。'
      const candidate = current.items.find(item => item.id === candidateId)
      if (!candidate || candidate.values.role !== '候选试种') return '请选择一个候选试种点。'
      const taken = claimOf(candidate.id)
      if (taken) return `候选点「${candidate.name}」已由${teamLabel(taken.team)}交底，不能重复占用。`
      const covered = coverageWithCandidate(current.items, draft.parameters, current.claims, candidate)
      return commit({
        ...current,
        drafts: current.drafts.map(row => row.id === id ? {
          ...row, at: new Date().toISOString(), candidateId: candidate.id, candidateName: candidate.name,
          candidate: { ...candidate, values: { ...candidate.values } }, covered,
        } : row),
      })
    },
    recomputeDraft(id: string) {
      syncFromStorage()
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const draft = current.drafts.find(row => row.id === id)
      if (!draft) return '这份草案已经不存在。'
      if (draft.status !== 'open') return '已交底的草案不能再重算。'
      const inputs = current.items.filter(item => draft.inputIds.includes(item.id))
      if (!inputs.length) return '草案引用的记录已不存在，请回到演算页重新建立草案。'
      const run = createSnapshot(inputs, draft.parameters, draft.scenario, current.claims)
      const winnerId = run.outcome?.winnerId
      const winner = winnerId ? current.items.find(item => item.id === winnerId) : undefined
      const candidate = winner ?? current.items.find(item => item.id === draft.candidateId) ?? draft.candidate
      const covered = winner ? run.outcome!.covered : coverageWithCandidate(current.items, draft.parameters, current.claims, candidate)
      return commit({
        ...current,
        runs: [run, ...current.runs],
        drafts: current.drafts.map(row => row.id === id ? {
          ...row, at: new Date().toISOString(), runId: run.id, runResult: run.result,
          candidateId: candidate.id, candidateName: candidate.name,
          candidate: { ...candidate, values: { ...candidate.values } }, covered,
        } : row),
      })
    },
    discardDraft(id: string) {
      syncFromStorage()
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      return commit({ ...current, drafts: current.drafts.filter(draft => draft.id !== id || draft.status !== 'open') })
    },
    async submitDraft(id: string): Promise<string> {
      return withLock(() => {
        syncFromStorage()
        if (current.role === 'reader') return '访客不能交底。'
        const draft = current.drafts.find(row => row.id === id)
        if (!draft) return '这份草案已经不存在。'
        if (draft.status !== 'open') return '这份草案已经交底。'
        const taken = claimOf(draft.candidateId)
        if (taken && taken.draftId !== draft.id) {
          const owner = current.handoffs.find(handoff => handoff.draftId === taken.draftId)
          const when = owner?.at ?? taken.at
          return `候选点「${draft.candidateName}」已由${teamLabel(taken.team)}在 ${new Date(when).toLocaleString('zh-CN')} 交底，本班草案仍保留，请换点或调整后再交底。`
        }
        const candidate = draft.candidate
        const covered = draftCoverage(draft, current)
        const missing = draft.covered.filter(targetId => !covered.includes(targetId))
        if (missing.length) {
          const names = missing.map(targetId => current.items.find(item => item.id === targetId)?.name ?? targetId)
          return `花期记录更新后，草案原定覆盖的${names.join('、')}已有缺口，草案已失效，请重算后再交底。`
        }
        const claim: Claim = {
          candidateId: draft.candidateId, candidateName: draft.candidateName, team: draft.team,
          draftId: draft.id, at: new Date().toISOString(),
          item: { ...candidate, values: { ...candidate.values } },
        }
        const items = current.items.filter(item => draft.inputIds.includes(item.id) || item.id === draft.candidateId)
        const frozen = createSnapshot(items, draft.parameters, draft.scenario, [...current.claims, claim])
        const handoff: Handoff = {
          id: crypto.randomUUID(), runId: draft.runId, draftId: draft.id, at: claim.at, note: '',
          team: draft.team, candidateId: draft.candidateId, candidateName: draft.candidateName,
          covered, status: 'submitted', frozen,
        }
        return commit({
          ...current,
          handoffs: [handoff, ...current.handoffs],
          claims: [...current.claims, claim],
          drafts: current.drafts.map(row => row.id === draft.id ? { ...row, status: 'submitted', covered } : row),
        })
      })
    },
    async sign(handoffId: string, note: string): Promise<string> {
      return withLock(() => {
        syncFromStorage()
        if (current.role !== 'reviewer') return '请切换到复核员后签发。'
        if (!note.trim()) return '请填写交接说明。'
        const handoff = current.handoffs.find(row => row.id === handoffId)
        if (!handoff) return '这份交底记录已经不存在。'
        if (handoff.status === 'signed') return '这份记录已签发。'
        return commit({
          ...current,
          handoffs: current.handoffs.map(row => row.id === handoffId
            ? { ...row, status: 'signed', note: note.trim(), signedAt: new Date().toISOString() }
            : row),
        })
      })
    },
  }
}

/** 按当前记录重算草案候选点能覆盖的苗列，候选点本身沿用草案冻结的资料。 */
export function draftCoverage(draft: Draft, state: Pick<State, 'items' | 'claims'>): string[] {
  const frozen = draft.candidate
  const items = state.items.some(item => item.id === frozen.id)
    ? state.items.map(item => item.id === frozen.id ? frozen : item)
    : [...state.items, frozen]
  return coverageWithCandidate(items, draft.parameters, state.claims, frozen)
}

/** 草案当前是否还能按原定覆盖交底。 */
export function draftStatus(draft: Draft, state: Pick<State, 'items' | 'claims'>): 'submitted' | 'conflict' | 'stale' | 'ready' {
  if (draft.status !== 'open') return 'submitted'
  const claim = state.claims.find(row => row.candidateId === draft.candidateId)
  if (claim && claim.draftId !== draft.id) return 'conflict'
  const covered = draftCoverage(draft, state)
  return draft.covered.some(targetId => !covered.includes(targetId)) ? 'stale' : 'ready'
}

export function claimedIds(state: State) {
  return splitClaims(state.items, state.claims).claimed
}

export const workspace = createWorkspace()
