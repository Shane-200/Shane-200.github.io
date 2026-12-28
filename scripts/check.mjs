// node scripts/check.mjs — offline checks for the static site. No site code is executed.
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { Script } from 'node:vm'
import { spawnSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const origin = 'https://shanezone.com'
const read = file => readFileSync(join(root, file), 'utf8')
const errors = []
function scan(dir = '') {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .filter(entry => !entry.name.startsWith('.') && entry.name !== 'node_modules')
    .flatMap(entry => entry.isDirectory() ? scan(dir + entry.name + '/') : [dir + entry.name])
}
const files = new Set(scan())
const pages = new Map()
const urls = new Set()
const links = []
const attr = (tag, key) => tag.match(new RegExp('\\s' + key + '\\s*=\\s*(["\\x27])(.*?)\\1', 'is'))?.[2]
const has = (tag, name) => attr(tag, 'class')?.split(/\s+/).includes(name)
const pathUrl = file => origin + '/' + file.replace(/(^|\/)index\.html$/, '$1')

function syntax(source, file, type) {
  try {
    if (type === 'module') {
      const result = spawnSync(process.execPath, ['--check', '--input-type=module'], {input:source, encoding:'utf8'})
      if (result.status !== 0) errors.push(file + ' ' + (result.stderr || result.error))
    } else if (/^(application\/(ld\+)?json|importmap)$/.test(type)) {
      JSON.parse(source)
    } else if (!type || /^(application|text)\/javascript$/.test(type)) {
      new Script(source, { filename:file })
    }
  } catch (err) { errors.push(file + ' ' + err.message) }
}

for (const file of files) {
  if (!file.endsWith('.html') || file === 'preview.html') continue
  let scriptId = 0
  const html = read(file).replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi, (_, tag, code) => {
      if (!attr(tag,'src')) syntax(code, file + ' script ' + ++scriptId, attr(tag,'type'))
      return tag + '</script>'
    })
  const ids = new Set()
  const canonical = []
  for (const [tag] of html.matchAll(/<[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const id = attr(tag, 'id')
    if (id && ids.has(id)) errors.push(file + ' duplicate #' + id)
    if (id) ids.add(id)
    if (attr(tag, 'rel') === 'canonical') canonical.push(attr(tag, 'href'))
    const link = attr(tag,'href') ?? attr(tag,'src')
    if (link && !link.startsWith('data:')) links.push({file, link, tag})
  }
  if (file !== '404.html') {
    const expected = pathUrl(file)
    urls.add(expected)
    if (canonical.length !== 1 || canonical[0] !== expected) errors.push(file + ' expected canonical ' + expected)
  }
  pages.set(file, {html, ids})
}

const checked = new Set()
for (const {file, link, tag} of links) {
  try {
    const url = new URL(link, pathUrl(file))
    if (url.origin !== origin) continue
    let target = decodeURIComponent(url.pathname.slice(1))
    if (!target || target.endsWith('/')) target += 'index.html'
    if (!files.has(target)) errors.push(file + ' broken link ' + link)
    else if (url.hash && pages.has(target) && !pages.get(target).ids.has(decodeURIComponent(url.hash.slice(1)))) {
      errors.push(file + ' missing anchor ' + link)
    } else if (/^<script\b/i.test(tag) && !checked.has(target)) {
      syntax(read(target), target, attr(tag, 'type'))
      checked.add(target)
    }
  } catch (err) { errors.push(file + ' invalid link ' + link + ' ' + err.message) }
}

const sitemap = new Set()
for (const [, loc] of read('sitemap.xml').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
  if (sitemap.has(loc)) errors.push('Duplicate sitemap entry ' + loc)
  if (!urls.has(loc)) errors.push('Unexpected sitemap entry ' + loc)
  sitemap.add(loc)
}
for (const url of urls) if (!sitemap.has(url)) errors.push('Missing sitemap entry ' + url)

const home = pages.get('index.html').html
let tools = 0, posts = 0
for (const [, tag, body] of home.matchAll(/(<section\b(?=[^>]*(?:\sdata-group=|\sid=["']posts["']))[^>]*>)([\s\S]*?)<\/section>/gi)) {
  const isPosts = attr(tag,'id') === 'posts'
  const cards = [...body.matchAll(/<(?:article|a)\b[^>]*>/gi)]
    .filter(([t]) => has(t, isPosts ? 'post-card' : 'card'))
  const count = body.match(/<span class=["']count["']>\s*(\d+)\s*(?:个工具|篇)/)?.[1]
  if (cards.length !== Number(count)) errors.push('index.html #' + attr(tag, 'id') + ' expected count ' + cards.length)
  if (isPosts) posts += cards.length
  else tools += cards.length
}
if (!tools || !posts) errors.push('Missing homepage tools or posts')
const allCards = [...home.matchAll(/<(?:article|a)\b[^>]*>/gi)].map(([tag]) => tag)
if (tools !== allCards.filter(t => has(t,'card')).length) errors.push('Uncounted tool card')
if (posts !== allCards.filter(t => has(t,'post-card')).length) errors.push('Uncounted post card')
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else console.log('OK | pages', pages.size, '| sitemap', urls.size, '| tools', tools, '| posts', posts)
