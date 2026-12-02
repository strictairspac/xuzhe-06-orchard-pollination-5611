import type { Claim, Finding, Item, Parameters, Result } from '../core/types'

function coordinateDistance(a: Item, b: Item): number {
  return Math.hypot(Number(a.values.x) - Number(b.values.x), Number(a.values.y) - Number(b.values.y))
}

export function overlappingDays(a: Item, b: Item): number {
  const first = Math.max(Number(a.values.open), Number(b.values.open))
  const last = Math.min(Number(a.values.close), Number(b.values.close))
  return Math.max(0, last - first + 1)
}

/**
 * 已交底的点退出候选池，同时按交底时冻结的资料充当供粉株。
 * 之后的记录修改不再回溯改变这份冻结资料。
 */
export function splitClaims(items: Item[], claims: Claim[]) {
  const claimed = new Set(claims.map(claim => claim.candidateId))
  const donors: Item[] = claims.map(claim => ({ ...claim.item, values: { ...claim.item.values, role: '现有供粉' } }))
  return {
    claimed,
    pool: items.filter(item => !claimed.has(item.id)),
    donors,
  }
}

export function evaluate(items: Item[], p: Parameters, claims: Claim[] = []): Result {
  const { pool, donors } = splitClaims(items, claims)
  const radius = Number(p.distance)
  const minimum = Number(p.overlap)
  const allowTrial = p.mode === '单株试种'
  const invalid = pool.filter(item => !(Number(item.values.close) >= Number(item.values.open)))
  const valid = pool.filter(item => !invalid.includes(item))
  const targets = valid.filter(item => item.values.role === '需授粉')
  const established = [...valid.filter(item => item.values.role === '现有供粉'), ...donors]
  const matches = (target: Item, donor: Item) => target.values.family !== donor.values.family
    && coordinateDistance(target, donor) <= radius
    && overlappingDays(target, donor) >= minimum
  const planFor = (extraDonors: Item[]) => targets.map(target => ({
    target, neighbors: [...established, ...extraDonors].filter(donor => matches(target, donor))
      .sort((left, right) => coordinateDistance(target, left) - coordinateDistance(target, right) || left.id.localeCompare(right.id)),
  }))
  const before = planFor([])
  const beforeCount = before.filter(row => row.neighbors.length).length
  const candidates = valid.filter(item => item.values.role === '候选试种').map(candidate => ({
    candidate, gains: before.filter(row => !row.neighbors.length && matches(row.target, candidate)).length,
  })).sort((left, right) => right.gains - left.gains || left.candidate.id.localeCompare(right.candidate.id))
  const best = candidates[0]
  const winner = allowTrial && best && best.gains > 0 ? best : undefined
  const plan = winner ? planFor([winner.candidate]) : before
  const coverage = plan.filter(row => row.neighbors.length).length
  const covered = plan.filter(row => row.neighbors.length).map(row => row.target.id)
  const findings: Finding[] = [
    ...plan.map(({ target, neighbors }): Finding => {
      const donor = neighbors[0]
      return {
        id: target.id, title: target.name, tone: donor ? 'good' : 'warn',
        detail: donor ? `最近邻 ${donor.name}，间距 ${coordinateDistance(target, donor).toFixed(1)} m，重叠 ${overlappingDays(target, donor)} 日。` : '样本中没有同时满足品系、距离及花期要求的供粉点。',
        value: donor ? `${neighbors.length} 个可用邻株` : '待补株',
      }
    }),
    ...(allowTrial ? candidates.map(({ candidate, gains }): Finding => ({
      id: candidate.id, title: candidate.name, tone: gains ? 'good' : 'neutral',
      detail: winner?.candidate.id === candidate.id ? '本轮建议试种，单株改善最多。' : '与现有供粉点共同计算的独立试种对照。',
      value: `新增 ${gains} 列`,
    })) : []),
    ...invalid.map((item): Finding => ({
      id: item.id, title: item.name, tone: 'warn', detail: '末花观测日需在始花观测日当天或以后。', value: '花期无效',
    })),
  ]

  return {
    headline: targets.length ? `${winner ? '补植后可覆盖' : '现状覆盖'} ${coverage} / ${targets.length} 列` : '等待有效的需授粉苗列',
    summary: winner ? `按当前训练参数，${winner.candidate.name}新增覆盖 ${winner.gains} 列。请班长复核后再填试种建议。`
      : '保持现有样例供粉点，逐列复核最近邻和花期交叠。',
    metrics: [
      { label: '现有覆盖', value: String(beforeCount), detail: `共 ${targets.length} 个有效苗列` },
      { label: '仍需补株', value: String(targets.length - coverage), detail: `距离 ≤ ${radius} m，重叠 ≥ ${minimum} 日` },
      { label: '候选点', value: String(candidates.length), detail: allowTrial ? '逐点独立试种' : '本轮仅检查现状' },
    ],
    findings,
    plot: {
      title: '每列可用供粉邻株', unit: '株', variant: 'bars',
      marks: plan.map(({ target, neighbors }) => ({ label: target.name, value: neighbors.length, group: String(target.values.family) })),
    },
    outcome: { winnerId: winner?.candidate.id, winnerName: winner?.candidate.name, covered },
  }
}

/** 给定草案候选点，算出它当前还能覆盖哪些苗列。 */
export function coverageWithCandidate(items: Item[], p: Parameters, claims: Claim[], candidate: Item) {
  const { pool, donors } = splitClaims(items, claims)
  const valid = pool.filter(item => Number(item.values.close) >= Number(item.values.open))
  const targets = valid.filter(item => item.values.role === '需授粉')
  const established = [...valid.filter(item => item.values.role === '现有供粉'), ...donors]
  const covered = targets.filter(target => target.values.family !== candidate.values.family
    && coordinateDistance(target, candidate) <= Number(p.distance)
    && overlappingDays(target, candidate) >= Number(p.overlap)).map(target => target.id)
  // 现有供粉株本身仍能单独覆盖的苗列也要保留
  for (const target of targets) {
    if (covered.includes(target.id)) continue
    if (established.some(donor => donor.values.family !== target.values.family
      && coordinateDistance(target, donor) <= Number(p.distance)
      && overlappingDays(target, donor) >= Number(p.overlap))) covered.push(target.id)
  }
  return covered
}
