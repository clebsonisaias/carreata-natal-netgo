import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')

const apiProc = spawn(process.execPath, [path.join(__dirname, 'index.mjs')], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: process.env.PORT || '3001',
  },
})

const viteBin = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const webProc = spawn(viteBin, ['vite', '--port', '5173', '--host', '127.0.0.1'], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
  env: process.env,
})

let shuttingDown = false

function shutdown(signal) {
  if (shuttingDown) {
    return
  }
  shuttingDown = true
  apiProc.kill(signal)
  webProc.kill(signal)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

apiProc.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown('SIGTERM')
    process.exit(code ?? 1)
  }
})

webProc.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown('SIGTERM')
    process.exit(code ?? 0)
  }
})
