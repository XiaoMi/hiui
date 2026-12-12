'use strict'

// Run Node's real package resolver and Sass outside Jest's SCSS module mapper.
const path = require('path')
const { createRequire } = require('module')
const sass = require('sass')
let networkAttempts = 0
for (const [name, methods] of [
  ['http', ['request', 'get']],
  ['https', ['request', 'get']],
  ['net', ['connect', 'createConnection']],
  ['tls', ['connect']],
]) {
  const module = require(name)
  for (const method of methods) {
    module[method] = function rejectUnexpectedNetwork() {
      networkAttempts += 1
      throw new Error(`unexpected ${name}.${method} during stylesheet compilation`)
    }
  }
}

const [packageDir, mode, selector, declaration] = process.argv.slice(2)
const nativeRequire = createRequire(path.join(packageDir, 'package.json'))
let stage = 'package-resolution'
try {
  const filename =
    mode === 'specifier' ? nativeRequire.resolve(selector) : path.resolve(packageDir, selector)
  stage = 'sass-compilation'
  const css = sass
    .renderSync({
      data: `@import "${filename.replace(/\\/g, '/')}";\n${declaration}\n`,
      outputStyle: 'expanded',
    })
    .css.toString()
    .trim()
  process.stdout.write(JSON.stringify({ status: 'compiled', filename, css, networkAttempts }))
} catch (error) {
  process.stdout.write(
    JSON.stringify({
      status: 'failed',
      stage,
      code: error.code,
      message: error.message,
      networkAttempts,
    })
  )
  process.exitCode = 1
}
