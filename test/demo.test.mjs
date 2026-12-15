import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const entry = fileURLToPath(new URL('../demo.mjs', import.meta.url))

function state(t) {
  const directory = mkdtempSync(join(tmpdir(), 'workforce-demo-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return directory
}

function command(directory, ...args) {
  const child = spawnSync(process.execPath, [entry, ...args, '--state', directory], { encoding: 'utf8' })
  if (child.error) throw child.error
  return {
    ...child,
    output: child.status === 0 ? JSON.parse(child.stdout.trim().split('\n').at(-1)) : undefined
  }
}

test('Контролёр возвращает первую версию, владелец явно утверждает вторую', t => {
  const directory = state(t)
  const run = command(directory, 'run')
  assert.match(run.stdout, /Контроль качества вернул версию 1 на доработку/)
  assert.deepEqual(run.output, {
    status: 'awaiting-approval',
    revision: 2,
    summary: 'К заказу — 3 | Сумма по известным ценам — 12,75 $ | Без цены — 1'
  })
  assert.equal(command(directory, 'approve', '--revision', '1').status, 1)
  assert.equal(command(directory, 'approve', '--revision', '2').output.status, 'approved')
  assert.equal(command(directory, 'run').output.status, 'approved')
})

test('Новый процесс использует сохранённый ответ без повторного запуска роли', t => {
  const directory = state(t)
  assert.equal(command(directory, 'run', '--interrupt', 'after-receipt').output.status, 'interrupted')
  assert.ok(readdirSync(directory).includes('r1-design.receipt.json'))
  const resumed = command(directory, 'run')
  assert.match(resumed.stdout, /Восстановлен этап r1-design/)
  assert.doesNotMatch(resumed.stdout, /Запущен этап r1-design/)
  assert.equal(resumed.output.status, 'awaiting-approval')
})

test('Резерв без ответа останавливает повторную попытку и сохраняет файлы', t => {
  const directory = state(t)
  assert.equal(command(directory, 'run', '--interrupt', 'after-reservation').output.status, 'interrupted')
  const before = readdirSync(directory)
  assert.deepEqual(command(directory, 'run').output, { status: 'needs-reconciliation', stage: 'r1-design' })
  assert.deepEqual(readdirSync(directory), before)
})
