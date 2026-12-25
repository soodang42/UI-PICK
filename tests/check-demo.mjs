// Run from the repository root. Replace the demo only after verifying dist.
import {execFileSync} from 'node:child_process'
import {mkdirSync,copyFileSync,renameSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
run('build.mjs')
const checks=['tests/corrections-browser.mjs','tests/demo-layout.mjs']
for(const test of checks)run(test)
mkdirSync('demo',{recursive:true})
const tmp='demo/.day20-'+process.pid+'.html'
copyFileSync('dist/index.html',tmp)
assert.ok(readFileSync(tmp).equals(readFileSync('dist/index.html')))
renameSync(tmp,'demo/UI-PICK.html')
for(const test of checks)run(test,'--demo')
console.log('Verified demo/UI-PICK.html')
