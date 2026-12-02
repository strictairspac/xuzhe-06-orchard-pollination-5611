import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {"key": "role", "label": "点位用途", "type": "select", "options": ["需授粉", "现有供粉", "候选试种"]},
  {"key": "family", "label": "模拟品系", "type": "select", "options": ["甲", "乙", "丙"]},
  {"key": "x", "label": "东向坐标", "type": "number", "unit": "m", "min": 0, "max": 500, "step": 1},
  {"key": "y", "label": "北向坐标", "type": "number", "unit": "m", "min": 0, "max": 500, "step": 1},
  {"key": "open", "label": "始花观测日", "type": "number", "unit": "日", "min": 1, "max": 90, "step": 1},
  {"key": "close", "label": "末花观测日", "type": "number", "unit": "日", "min": 1, "max": 90, "step": 1},
]

export const seedRecords: Item[] = [
  {"id": "OR01", "name": "北一列", "group": "北侧", "values": {"role": "需授粉", "family": "甲", "x": 6, "y": 13, "open": 4, "close": 13}, "note": "每列取一株中心样点。"},
  {"id": "OR02", "name": "北二列", "group": "北侧", "values": {"role": "需授粉", "family": "乙", "x": 14, "y": 14, "open": 6, "close": 12}, "note": "第六日确认始花。"},
  {"id": "OR03", "name": "东一列", "group": "东侧", "values": {"role": "需授粉", "family": "甲", "x": 27, "y": 12, "open": 5, "close": 14}, "note": "近地头路口，需注意与北侧点间距。"},
  {"id": "OR04", "name": "东二列", "group": "东侧", "values": {"role": "需授粉", "family": "甲", "x": 28, "y": 6, "open": 7, "close": 14}, "note": "窄行采用东侧斜撑。"},
  {"id": "OR05", "name": "南一列", "group": "南侧", "values": {"role": "需授粉", "family": "乙", "x": 9, "y": 2, "open": 5, "close": 11}, "note": "中心靠南，离现有甲组 10 m。"},
  {"id": "OR06", "name": "甲组定植株", "group": "现有供粉", "values": {"role": "现有供粉", "family": "甲", "x": 10, "y": 11, "open": 4, "close": 15}, "note": "已有四季采样。"},
  {"id": "OR07", "name": "乙组定植株", "group": "现有供粉", "values": {"role": "现有供粉", "family": "乙", "x": 3, "y": 9, "open": 5, "close": 15}, "note": "离北一列最近。"},
  {"id": "OR08", "name": "东端补株点", "group": "候选", "values": {"role": "候选试种", "family": "丙", "x": 25, "y": 9, "open": 6, "close": 14}, "note": "套用模拟丙组花期，易维护。"},
  {"id": "OR09", "name": "南端补株点", "group": "候选", "values": {"role": "候选试种", "family": "丙", "x": 11, "y": 3, "open": 8, "close": 13}, "note": "南端预留的带标识位置。"},
]
