import type { Handoff } from './types'
import { meta } from './workspace'

/** 已签凭证按交底时冻结的内容导出，不受后续演算或记录修改影响。 */
export function exportHandoff(handoff: Handoff) {
  const text = JSON.stringify({
    workspace: meta.title,
    scenario: handoff.frozen.scenario,
    parameters: handoff.frozen.parameters,
    inputs: handoff.frozen.inputs,
    covered: handoff.covered,
    candidate: handoff.candidateName,
    team: handoff.team === 'north' ? '北班' : '南班',
    submittedAt: handoff.at,
    signedAt: handoff.signedAt ?? null,
    note: handoff.note,
    result: handoff.frozen.result,
    run: handoff.frozen,
    handoff,
  }, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + handoff.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
