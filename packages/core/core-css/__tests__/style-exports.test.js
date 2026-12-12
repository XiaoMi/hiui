const path = require('path')
const { spawnSync } = require('child_process')

const packageDir = path.resolve(__dirname, '..')
const fixture = path.join(__dirname, 'fixtures/compile-style-entry.cjs')
const currentCss = '.probe {\n  color: var(--hi-v5-color-gray-500, #babcc2);\n}'
const legacyCss = '.probe {\n  color: red;\n}'
const colorDeclaration = '.probe { color: use-color("gray", 500); }'
const redDeclaration = '.probe { color: red; }'

beforeAll(() => {
  // Build the styles with the same script used to publish this package.
  const script = require('../package.json').scripts['build:copy'].split(/\s+/)
  expect(script.shift()).toBe('copyfiles')
  const metadataPath = require.resolve('copyfiles/package.json')
  const bin = require(metadataPath).bin.copyfiles
  const cli = path.resolve(path.dirname(metadataPath), bin)
  const outputDir = path.resolve(packageDir, 'lib')
  expect(path.relative(packageDir, outputDir)).toBe('lib')
  const built = spawnSync(process.execPath, [cli, ...script], {
    cwd: packageDir,
    encoding: 'utf8',
    timeout: 30000,
  })
  if (built.error || built.status !== 0) {
    throw new Error(`stylesheet build failed: ${built.error || built.stderr}`)
  }
})

function compile(mode, selector, declaration) {
  const result = spawnSync(process.execPath, [fixture, packageDir, mode, selector, declaration], {
    cwd: packageDir,
    encoding: 'utf8',
    timeout: 30000,
  })
  if (result.error || !result.stdout) {
    throw new Error(`native compiler did not return a result: ${result.error || result.stderr}`)
  }
  const data = JSON.parse(result.stdout)
  expect(data.networkAttempts).toBe(0)
  if (result.status !== 0) {
    throw new Error(`SCSS package import failed (${data.stage}, ${data.code}): ${data.message}`)
  }
  expect(data.status).toBe('compiled')
  return data
}

describe('published SCSS entry points', () => {
  test('compiles the documented lib stylesheet import', () => {
    const data = compile('specifier', '@hi-ui/core-css/lib/index.scss', colorDeclaration)
    expect(data.filename).toBe(path.join(packageDir, 'lib/index.scss'))
    expect(data.css).toBe(currentCss)
  })

  test('compiles the documented legacy root stylesheet import', () => {
    const data = compile('specifier', '@hi-ui/core-css/index.scss', redDeclaration)
    expect(data.filename).toBe(path.join(packageDir, 'index.scss'))
    expect(data.css).toBe(legacyCss)
  })

  test('resolves the package entry to a real published stylesheet', () => {
    const data = compile('specifier', '@hi-ui/core-css', redDeclaration)
    expect(data.filename).toBe(path.join(packageDir, 'index.scss'))
    expect(data.css).toBe(legacyCss)
  })

  test('keeps nested published theme stylesheets accessible', () => {
    const data = compile('specifier', '@hi-ui/core-css/lib/themes/color.scss', colorDeclaration)
    expect(data.filename).toBe(path.join(packageDir, 'lib/themes/color.scss'))
    expect(data.css).toBe(currentCss)
  })

  test('preserves the current stylesheet CSS when imported by file path', () => {
    expect(compile('relative', 'lib/index.scss', colorDeclaration).css).toBe(currentCss)
  })

  test('preserves the legacy stylesheet CSS when imported by file path', () => {
    expect(compile('relative', 'index.scss', redDeclaration).css).toBe(legacyCss)
  })
})
