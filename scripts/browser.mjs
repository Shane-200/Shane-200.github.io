import {createRequire} from 'node:module'
import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const browser=await chromium.launch({channel:'msedge',headless:true})
const page=await browser.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const origin='https://shanezone.com'
await page.route('**/*',async route=>{
 const url=new URL(route.request().url())
 if(url.origin!==origin)return route.abort()
 const file=resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''))
 if(!file.startsWith(process.cwd()))return route.abort()
 try{await route.fulfill({path:file})}catch{errors.push('Missing '+url.pathname);await route.abort()}
})
const visit=path=>page.goto(origin+'/'+path)
try{
 const paths=['','404.html',...['posts','sections'].flatMap(dir=>readdirSync(dir).filter(f=>f.endsWith('.html')).map(f=>dir+'/'+f))]
 for(const width of [320,390,1366]){
  await page.setViewportSize({width,height:850})
  for(const path of paths){
   await visit(path)
   const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   if(extra>1)errors.push([path,width,extra])
  }
 }
 console.log('Layout',paths.length,errors)
 await visit('')
 assert.equal(await page.locator('#explore a').count(),5)
 await page.locator('input[type=search],#search').first().fill('json')
 assert.equal(await page.locator('.card:visible').count(),1)
 await page.locator('.card:visible .fav').click()
 await page.locator('input[type=search],#search').first().fill('')
 await page.click('[data-filter=fav]')
 assert.equal(await page.locator('.card:visible').count(),1)
 await page.click('#themeBtn')
 await visit('sections/json.html')
 assert.equal(await page.getAttribute('html','data-theme'),'light')
 const raw='{"id":9007199254740993,"id":1,"a":["a b",{},true]}'
 await page.fill('#json',raw);await page.click('#pretty')
 assert((await page.inputValue('#result')).includes('9007199254740993'))
 await page.fill('#json',await page.inputValue('#result'));await page.click('#minify')
 assert.equal(await page.inputValue('#result'),raw)
 await page.fill('#json','{');await page.click('#pretty');assert(await page.isDisabled('#copy'))
 await visit('sections/qr.html')
 await page.fill('#qr','你好 ShaneZone')
 const png=Buffer.from((await page.getAttribute('#save','href')).split(',')[1],'base64')
 assert(png.length>100)
 await page.fill('#qr','字'.repeat(270));assert(await page.isHidden('#save'))
 await visit('sections/image.html')
 await page.click('#compress');assert(await page.isHidden('#save'))
 await page.setInputFiles('#photo',{name:'demo.png',mimeType:'image/png',buffer:png})
 await page.click('#compress');await page.waitForSelector('#save',{timeout:5000})
 assert.equal(await page.getAttribute('#save','download'),'demo-small.webp')
 assert(await page.evaluate(()=>document.getElementById('preview').naturalWidth>0))
 await visit('sections/lab.html')
 const selects=page.locator('#duel select')
 for(let i=0;i<6;i++)await selects.nth(i).selectOption('0')
 assert.match(await page.innerText('#duel .res'),/平局/)
 await selects.nth(3).selectOption('5');assert.match(await page.innerText('#duel .res'),/B 领先 5/)
 await page.click('#duel button');assert.match(await page.innerText('#duel .res'),/6 项/)
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#export')])
 assert(readFileSync(await download.path(),'utf8').includes('任务交接'))
 await page.click('#reset');assert(await page.isDisabled('#export'))
 await visit('posts/clean-lines.html');await page.fill('#src','A\n\nB\n\nA')
 await page.uncheck('#blank');assert.equal(await page.inputValue('#result'),'A\n\nB')
 await page.check('#blank');assert.equal(await page.inputValue('#result'),'A\nB')
 assert.deepEqual(errors,[])
 console.log('PASS: navigation, favorites, theme, JSON, QR PNG, WebP, scoring, Markdown, dedup')
}finally{await browser.close()}
