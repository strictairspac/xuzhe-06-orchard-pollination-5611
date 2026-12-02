import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {"key": "distance", "label": "距离上限", "type": "number", "unit": "m", "min": 1, "max": 100, "step": 1},
  {"key": "overlap", "label": "交叠天数", "type": "number", "unit": "日", "min": 1, "max": 30, "step": 1},
  {"key": "mode", "label": "候选范围", "type": "select", "options": ["只看现状", "单株试种"]},
]

export const scenarios: Scenario[] = [
  {"name": "常规覆盖", "description": "在宽距离口径下核对现有供粉情况。", "values": {"distance": 24, "overlap": 3, "mode": "只看现状"}},
  {"name": "近邻单株试种", "description": "半径收紧至 12 m，挑选改善最多的候选点。", "values": {"distance": 12, "overlap": 4, "mode": "单株试种"}},
  {"name": "花期偏短", "description": "要求至少九天交叠，比较现状和候选。", "values": {"distance": 12, "overlap": 9, "mode": "单株试种"}},
]
