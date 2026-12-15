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

test('QA returns version one and the owner approves version two explicitly', t => {
  const directory = state(t)
  const run = command(directory, 'run')
  assert.match(run.stdout, /QA returned revision 1/)
  assert.deepEqual(run.output, {
    status: 'awaiting-approval',
    revision: 2,
    summary: '3 to order | known subtotal $12.75 | 1 without a price'
  })
  assert.equal(command(directory, 'approve', '--revision', '1').status, 1)
  assert.equal(command(directory, 'approve', '--revision', '2').output.status, 'approved')
  assert.equal(command(directory, 'run').output.status, 'approved')
})

test('a later process consumes the saved receipt without rerunning the role', t => {
  const directory = state(t)
  assert.equal(command(directory, 'run', '--interrupt', 'after-receipt').output.status, 'interrupted')
  assert.ok(readdirSync(directory).includes('r1-design.receipt.json'))
  const resumed = command(directory, 'run')
  assert.match(resumed.stdout, /Recovered r1-design/)
  assert.doesNotMatch(resumed.stdout, /Dispatched r1-design/)
  assert.equal(resumed.output.status, 'awaiting-approval')
})

test('a reservation alone stops the retry and leaves the existing files intact', t => {
  const directory = state(t)
  assert.equal(command(directory, 'run', '--interrupt', 'after-reservation').output.status, 'interrupted')
  const before = readdirSync(directory)
  assert.deepEqual(command(directory, 'run').output, { status: 'needs-reconciliation', stage: 'r1-design' })
  assert.deepEqual(readdirSync(directory), before)
})
