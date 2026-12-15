import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { approve, run, status } from './src/workflow.mjs'

try {
  const { positionals, values } = parseArgs({
    options: { state: { type: 'string', default: '.demo-state' },
               interrupt: { type: 'string' }, revision: { type: 'string' } },
    allowPositionals: true
  })
  const directory = resolve(values.state)
  const [command] = positionals
  if (positionals.length !== 1 || !['run', 'status', 'approve'].includes(command)) {
    throw new Error('Usage: node demo.mjs <run|status|approve> [--state DIRECTORY] [--interrupt after-reservation|after-receipt] [--revision NUMBER]')
  }
  if (values.interrupt && (command !== 'run' || !['after-reservation','after-receipt'].includes(values.interrupt))) {
    throw new Error('Choose a supported interruption for run')
  }
  let result
  if (command === 'run') {
    const items = JSON.parse(readFileSync(new URL('./fixtures/supply-order.json', import.meta.url), 'utf8'))
    result = run(directory, items, { interrupt: values.interrupt })
  } else if (command === 'approve') {
    result = approve(directory, Number(values.revision))
  } else {
    result = status(directory)
  }
  console.log(JSON.stringify(result))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
