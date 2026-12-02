import { useState } from 'react'
import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import FieldInput from '../components/FieldInput'
import ResultPanel from '../components/ResultPanel'
import ScenarioPicker from '../components/ScenarioPicker'
import SectionHead from '../components/SectionHead'

export default function Workbench() {
  const { items, role, runs, team, drafts, claims } = useWorkspace()
  const [scenarioIndex, setScenario] = useState(0)
  const [values, setValues] = useState({ ...scenarios[0].values })
  const [excluded, setExcluded] = useState<string[]>([])
  const [candidateId, setCandidateId] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const run = runs[0]
  const candidates = items.filter(item => item.values.role === '候选试种')
  const claimed = new Set(claims.map(claim => claim.candidateId))
  const teamDraft = drafts.find(draft => draft.team === team && draft.status === 'open')
  function choose(index: number) {
    setScenario(index)
    setValues({ ...scenarios[index].values })
    setError('')
    setMessage('')
  }
  function toggle(id: string) {
    setExcluded(excluded.includes(id) ? excluded.filter(value => value !== id) : [...excluded, id])
  }
  function createDraft() {
    if (!run) { setError('请先演算一次，再保存草案。'); setMessage(''); return }
    const result = workspace.createDraft(run.id, candidateId || (teamDraft?.candidateId ?? ''))
    if (result) { setError(result); setMessage('') }
    else { setError(''); setMessage('草案已保存到补植交底页，供本班班长调整后交底。') }
  }
  return <main>
    <SectionHead title={meta.modules[2]} hint="选择方案与输入记录，生成可以复核的结果，并把候选点存成本班草案。" />
    <div className="work-grid">
      <form className="panel" noValidate onSubmit={event => {
        event.preventDefault()
        setMessage('')
        setError(workspace.run(values, scenarios[scenarioIndex].name, items.filter(item => !excluded.includes(item.id)).map(item => item.id)) ?? '')
      }}>
        <h2>演算方案</h2><ScenarioPicker active={scenarioIndex} onChoose={choose} />
        <div className="form-grid compact">
          {controls.map(field => <FieldInput key={field.key} field={field} value={values[field.key] ?? ''}
            onValue={value => setValues({ ...values, [field.key]: value })} />)}
        </div>
        <fieldset className="checklist"><legend>输入记录</legend>
          {items.map(item => <label key={item.id}><input type="checkbox" checked={!excluded.includes(item.id)} onChange={() => toggle(item.id)} />{item.name}
            {claimed.has(item.id) && <small>（已交底，仅作供粉）</small>}</label>)}
        </fieldset>
        <div className="actions"><Button primary type="submit" disabled={role === 'reader'}>{meta.action}</Button>
          {run && <Link className="app-link" to="/handoff">转到{meta.modules[3]}</Link>}
        </div>
        {error && <p className="feedback" role="alert">{error}</p>}
      </form>
      <div className="result-stack">
        {run ? <ResultPanel result={run.result} /> : <section className="panel"><h2>等待演算</h2><p>{meta.method}</p></section>}
        <section className="panel">
          <div className="actions"><h2>本班草案</h2><StatusPill tone={teamDraft ? 'good' : 'neutral'}>{team === 'north' ? '北班' : '南班'} · {teamDraft ? '待调整' : '无'}</StatusPill></div>
          <p>候选点一旦交底就退出候选池，但仍按交底时的资料给别班苗列算供粉；本班草案会保留在交底页。</p>
          <div className="form-grid">
            <label className="field"><span>草案候选点</span><select value={candidateId || teamDraft?.candidateId || ''} onChange={event => setCandidateId(event.target.value)}>
              <option value="">请选择候选点</option>
              {candidates.map(item => <option key={item.id} value={item.id} disabled={claimed.has(item.id)}>
                {item.name}{claimed.has(item.id) ? '（已交底）' : ''}
              </option>)}
            </select></label>
          </div>
          <div className="actions action-row">
            <Button primary disabled={role === 'reader' || !run || !(candidateId || teamDraft?.candidateId)} onClick={createDraft}>
              {teamDraft ? '更新草案' : '保存草案'}
            </Button>
            {teamDraft && <Link className="app-link" to="/handoff">去交底</Link>}
          </div>
          {message && <p className="feedback ok" role="status">{message}</p>}
        </section>
      </div>
    </div>
  </main>
}
