import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// `tsx watch` luôn đọc stdin. Khi chạy trong concurrently trên Windows, stdin là pipe và API con
// bị treo lúc khởi động, nên ở đây không nối stdin vào.
const tsx = fileURLToPath(import.meta.resolve('tsx/cli'))
const args = ['watch', '--env-file-if-exists=.env', 'server/index.ts']
const child = spawn(process.execPath, [tsx, ...args], {
  stdio: ['ignore', 'inherit', 'inherit'],
})

child.on('exit', (code) => process.exit(code ?? 1))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
