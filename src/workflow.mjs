import { randomUUID } from 'node:crypto'
import { linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_REVISIONS = 3

function read(directory, name) {
  try {
    return JSON.parse(readFileSync(join(directory, name + '.json'), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
}

// Публикуем запись целиком, сохраняя ранее записанный файл.
function publish(directory, name, value) {
  const target = join(directory, name + '.json')
  const temporary = join(directory, randomUUID() + '.tmp')
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
  try {
    linkSync(temporary, target)
    return true
  } catch (error) {
    if (error.code === 'EEXIST') return false
    throw error
  } finally {
    unlinkSync(temporary)
  }
}

export function inspectStage(directory, revision, role) {
  const stage = `r${revision}-${role}`
  const reservation = read(directory, stage + '.dispatch')
  const receipt = read(directory, stage + '.receipt')
  const completion = read(directory, stage + '.done')
  if ((receipt && receipt.token !== reservation?.token) ||
      (completion && (completion.token !== reservation?.token || !receipt))) {
    throw new Error(`Несогласованные записи журнала для этапа ${stage}`)
  }
  return { stage, reservation, receipt, completion }
}

function execute(directory, revision, role, worker, interrupt, log) {
  const { stage, reservation, receipt, completion } = inspectStage(directory, revision, role)
  if (completion) return { output: receipt.output }
  if (receipt) {
    publish(directory, stage + '.done', { token: receipt.token })
    log(`Восстановлен этап ${stage} по сохранённому ответу`)
    return { output: receipt.output }
  }
  if (reservation) return { status: 'needs-reconciliation', stage }

  const token = randomUUID()
  if (!publish(directory, stage + '.dispatch', { token })) {
    return { status: 'needs-reconciliation', stage }
  }
  log(`Запущен этап ${stage}`)
  if (interrupt === 'after-reservation') return { status: 'interrupted', stage }
  const output = worker()
  publish(directory, stage + '.receipt', { token, output })
  if (interrupt === 'after-receipt') return { status: 'interrupted', stage }
  publish(directory, stage + '.done', { token })
  return { output }
}

function design(items, revision) {
  const pending = items.filter(item => !item.ordered)
  // В первой версии намеренно пропускаем позиции без цены, чтобы проверить возврат.
  const counted = revision === 1 ? pending.filter(item => item.unitPriceCents !== null) : pending
  return {
    items: counted.map(item => item.item),
    subtotalCents: counted.reduce((sum, item) => sum + item.quantity * (item.unitPriceCents ?? 0), 0),
    unpriced: counted.filter(item => item.unitPriceCents === null).length
  }
}

function format(plan) {
  const dollars = (plan.subtotalCents / 100).toFixed(2).replace('.', ',')
  return `К заказу — ${plan.items.length} | Сумма по известным ценам — ${dollars} $ | Без цены — ${plan.unpriced}`
}

function review(items, card) {
  const expected = { items: [], subtotalCents: 0, unpriced: 0 }
  for (const { item, quantity, unitPriceCents, ordered } of items) {
    if (ordered) continue
    expected.items.push(item)
    if (unitPriceCents === null) expected.unpriced++
    else expected.subtotalCents += quantity * unitPriceCents
  }
  const differences = []
  if (JSON.stringify(card.plan.items) !== JSON.stringify(expected.items)) differences.push('позиции к заказу')
  if (card.plan.subtotalCents !== expected.subtotalCents) differences.push('сумма по известным ценам')
  if (card.plan.unpriced !== expected.unpriced) differences.push('позиции без цены')
  if (card.summary !== format(expected)) differences.push('текст сводки')
  return { decision: differences.length ? 'revise' : 'pass', differences, expected }
}

export function run(directory, items, { interrupt, log = console.log } = {}) {
  mkdirSync(directory, { recursive: true })
  publish(directory, 'input', items)
  const snapshot = read(directory, 'input')
  if (JSON.stringify(snapshot) !== JSON.stringify(items)) throw new Error('Исходные данные отличаются от сохранённых для этого запуска')
  const approval = read(directory, 'approval')
  if (approval) return { status: 'approved', ...approval }

  for (let revision = 1; revision <= MAX_REVISIONS; revision++) {
    const plan = execute(directory, revision, 'design', () => design(snapshot, revision), interrupt, log)
    if (plan.status) return plan
    const card = execute(directory, revision, 'layout', () => ({
      plan: plan.output,
      summary: format(plan.output)
    }), interrupt, log)
    if (card.status) return card
    const qa = execute(directory, revision, 'qa', () => review(snapshot, card.output), interrupt, log)
    if (qa.status) return qa
    if (qa.output.decision === 'revise') {
      log(`Контроль качества вернул версию ${revision} на доработку — ${qa.output.differences.join(', ')}`)
      continue
    }
    const result = { revision, summary: card.output.summary }
    publish(directory, 'candidate', result)
    return status(directory)
  }
  return { status: 'revision-limit' }
}

export function status(directory) {
  const approval = read(directory, 'approval')
  if (approval) return { status: 'approved', ...approval }
  const candidate = read(directory, 'candidate')
  return candidate ? { status: 'awaiting-approval', ...candidate } : { status: 'no-candidate' }
}

export function approve(directory, revision) {
  const current = status(directory)
  if (!Number.isInteger(revision) || current.revision !== revision) {
    throw new Error('Укажи номер версии, ожидающей согласования')
  }
  if (current.status === 'approved') return current
  publish(directory, 'approval', { revision, summary: current.summary })
  return status(directory)
}
