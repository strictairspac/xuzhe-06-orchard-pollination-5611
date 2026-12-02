import { useState } from 'react'
import { Link } from 'react-router-dom'
import { exportHandoff } from '../core/exports'
import { draftCoverage, draftStatus } from '../core/state'
import { meta, rowTime } from '../core/workspace'
import type { Draft } from '../core/types'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import ResultPanel from '../components/ResultPanel'
import SectionHead from '../components/SectionHead'

const statusText = { submitted: '待签发', signed: '已签发', conflict: '候选点相撞', stale: '草案失效', ready: '可交底' }

function DraftCard({ draft }: { draft: Draft }) {
  const { items, claims, role } = useWorkspace()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const status = draftStatus(draft, { items, claims })
  const claim = claims.find(row => row.candidateId === draft.candidateId && row.draftId !== draft.id)
  const covered = draftCoverage(draft, { items, claims })
  const gaps = draft.covered.filter(id => !covered.includes(id)).map(id => items.find(item => item.id === id)?.name ?? id)
  const targets = draft.covered.map(id => items.find(item => item.id === id)?.name ?? id)
  const claimed = new Set(claims.map(row => row.candidateId))
  const alternatives = items.filter(item => item.values.role === '候选试种' && !claimed.has(item.id))
  async function submit() {
    setBusy(true)
    setError(await workspace.submitDraft(draft.id))
    setBusy(false)
  }
  return <section className="panel draft-card" data-status={status}>
    <div className="actions"><h2>本班草案 · {draft.candidateName}</h2>
      <StatusPill tone={status === 'ready' ? 'good' : status === 'conflict' || status === 'stale' ? 'warn' : 'neutral'}>{statusText[status]}</StatusPill></div>
    <p>{rowTime(draft.at)} · {draft.scenario}<br />原定覆盖 {draft.covered.length} 列：{targets.join('、') || '—'}</p>
    {status === 'conflict' && claim && <p className="feedback" role="alert">
      候选点「{draft.candidateName}」已由{claim.team === draft.team ? '另一页签的' : ''}{claim.team === 'north' ? '北班' : '南班'}在 {rowTime(claim.at)} 交底，本班草案保留在此，请改选候选点或调整参数后重排。</p>}
    {status === 'stale' && <p className="feedback" role="alert">
      花期记录更新后，原定覆盖的 {gaps.join('、')} 已有缺口，草案失效，请按当前花期重算后再交底。</p>}
    {status === 'conflict' && alternatives.length > 0 && role !== 'reader' && <div className="form-grid compact">
      <label className="field"><span>改选候选点</span><select value={alternatives[0].id} onChange={event => {
        if (event.target.value) setError(workspace.retargetDraft(draft.id, event.target.value))
      }}>
        {alternatives.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
    </div>}
    <details className="draft-detail"><summary>查看演算快照</summary>
      <ResultPanel result={draft.runResult} />
    </details>
    {draft.status === 'open' && <div className="actions action-row">
      <Button primary disabled={busy || role === 'reader' || status !== 'ready'} onClick={submit}>交底此草案</Button>
      <Button disabled={role === 'reader'} onClick={() => setError(workspace.recomputeDraft(draft.id) ?? '已按当前花期重算。')}>按当前花期重算</Button>
      <Button disabled={role === 'reader'} onClick={() => setError(workspace.discardDraft(draft.id))}>放弃草案</Button>
    </div>}
    {error && <p className={error.startsWith('已按') ? 'feedback ok' : 'feedback'} role="alert">{error}</p>}
  </section>
}

function HandoffCard({ handoffId }: { handoffId: string }) {
  const { role, handoffs } = useWorkspace()
  const handoff = handoffs.find(row => row.id === handoffId)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!handoff) return null
  const signed = handoff.status === 'signed'
  const frozen = handoff.frozen
  const rows = frozen.result.findings.filter(finding => handoff.covered.includes(finding.id))
  async function sign() {
    setBusy(true)
    setError(await workspace.sign(handoff!.id, note))
    setBusy(false)
  }
  return <section className="panel handoff-card" id={'handoff-' + handoff.id}>
    <div className="actions"><h2>{handoff.team === 'north' ? '北班' : '南班'}交底 · {handoff.candidateName}</h2>
      <StatusPill tone={signed ? 'good' : 'neutral'}>{statusText[handoff.status]}</StatusPill></div>
    <p>{rowTime(handoff.at)} · 冻结 {frozen.inputs.length} 条交底时资料 · 覆盖 {handoff.covered.length} 列</p>
    <table className="frozen-table" aria-label="交底时冻结的供粉对照">
      <thead><tr><th scope="col">苗列</th><th scope="col">交底时供粉情况</th></tr></thead>
      <tbody>{rows.map(finding => <tr key={finding.id}><th scope="row">{finding.title}</th><td>{finding.detail}</td></tr>)}</tbody>
    </table>
    {signed ? <p className="signed-note">{handoff.note}<br /><small>签发于 {rowTime(handoff.signedAt ?? handoff.at)}</small></p> :
      <label className="field"><span>交接说明</span><textarea rows={3} disabled={role !== 'reviewer'} value={note} onChange={event => setNote(event.target.value)} /></label>}
    <div className="actions action-row">
      {!signed && <Button primary disabled={busy || role !== 'reviewer'} onClick={sign}>{meta.handoff}</Button>}
      <Button onClick={() => exportHandoff(handoff)} disabled={!signed || role === 'reader'}>导出凭证</Button>
    </div>
    {error && <p className="feedback" role="alert">{error}</p>}
    {!signed && role !== 'reviewer' && <p>请切换到复核员签发。</p>}
  </section>
}

export default function Handoff() {
  const { handoffs, drafts, team } = useWorkspace()
  const openDrafts = drafts.filter(draft => draft.status === 'open')
  const teamDrafts = openDrafts.filter(draft => draft.team === team)
  const otherDrafts = openDrafts.filter(draft => draft.team !== team)
  return <main>
    <SectionHead title={meta.modules[3]} hint="检查草案原定覆盖是否仍成立，交底占点后签发并导出冻结凭证。" />
    <div className="handoff-grid">
      <div className="draft-column">
        <section className="panel"><h2>本班待交底</h2>
          {teamDrafts.map(draft => <DraftCard key={draft.id} draft={draft} />)}
          {!teamDrafts.length && <p>本班还没有待交底的草案。<Link className="app-link" to="/workbench">去{meta.modules[2]}保存草案</Link></p>}
        </section>
        {otherDrafts.length > 0 && <details className="panel other-drafts"><summary>别班待交底草案（只读）</summary>
          {otherDrafts.map(draft => <p key={draft.id}>{draft.team === 'north' ? '北班' : '南班'} · {draft.candidateName} · {rowTime(draft.at)}</p>)}
        </details>}
        <section className="panel"><h2>交底记录</h2>
          {!handoffs.length && <p>还没有已提交的交底。</p>}
          {handoffs.map(handoff => <a key={handoff.id} className="run-choice" href={'#handoff-' + handoff.id}>
            <strong>{handoff.team === 'north' ? '北班' : '南班'} · {handoff.candidateName}</strong>
            <small>{rowTime(handoff.at)} · {statusText[handoff.status]}</small></a>)}
        </section>
      </div>
      <div className="result-stack">
        {handoffs.map(handoff => <HandoffCard key={handoff.id} handoffId={handoff.id} />)}
        {!handoffs.length && <section className="panel"><h2>交接凭证</h2><p>交底后按交底时的资料冻结凭证，复核员签发后即可导出。</p></section>}
      </div>
    </div>
  </main>
}
