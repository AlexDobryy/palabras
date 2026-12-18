import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'

const base = 'http://127.0.0.1:5173'
const start = file => spawn(process.execPath,[file,...(file.endsWith('vite.js')?['client']:[])],{stdio:'inherit'})
async function ready(url, child){
  for(let i=0;i<100;i++){
    if(child.exitCode!==null) throw Error('Process exited')
    if((await fetch(url).catch(()=>null))?.ok) return
    await sleep(100)
  }
  throw Error('Unavailable '+url)
}
const api = 'server/dist/main.js'
const endpoint = 'http://127.0.0.1:3000/words'
const browser = await chromium.launch()
const page = await browser.newPage()
page.setDefaultTimeout(15000)
let server = start(api)
const vite = start('node_modules/vite/bin/vite.js')
try {
  await Promise.all([ready(base,vite),ready(endpoint,server)])
  const visible = text=>page.getByText(text,{exact:false}).first().waitFor()
  const submit = async(es,ru)=>{
    await page.getByLabel('На испанском').fill(es)
    await page.getByLabel('Перевод',{exact:true}).fill(ru)
    await page.getByRole('button',{name:/Добавить/}).click()
  }
  let release
  const gate = new Promise(resolve=>{release=resolve})
  await page.route('**/api/words',async route=>{await gate;await route.continue()},{times:1})
  await page.goto(base)
  await visible('Загружаем слова')
  release()
  await visible('¡Hola!')
  const response = method=>page.waitForResponse(r=>r.url().endsWith('/api/words')&&r.request().method()===method)
  const [created] = await Promise.all([response('POST'),submit('confiar','доверять')])
  assert.equal(created.status(),201)
  const word = await created.json()
  await visible('confiar')
  const [loaded] = await Promise.all([response('GET'),page.reload()])
  assert.deepEqual(await loaded.json(),[word])
  await visible('confiar')
  console.log('GET loading, empty, POST 201, reload GET OK')
  for(const spanish of ['', ' ']){
    await submit(spanish,'двор')
    await visible('Пробелов недостаточно')
    const result = await page.evaluate(async spanish=>{
      const r=await fetch('/api/words',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({spanish,russian:'двор'})})
      return [r.status,await (await fetch('/api/words')).json()]
    },spanish)
    assert.deepEqual(result,[400,[word]])
    assert.equal(await page.locator('article').count(),1)
  }
  await page.locator('.face').click()
  await visible('доверять')
  const progress = percent => page.locator('.score').filter({
    hasText:new RegExp('^'+percent+'$')
  }).waitFor()
  const [marked] = await Promise.all([
    page.waitForResponse(r=>r.request().method()==='PATCH' && r.url()===base+'/api/words/'+word.id),
    page.locator('.mark').click()
  ])
  assert.equal(marked.status(),200)
  assert.deepEqual(await marked.json(),{...word,learned:true})
  await progress('100%')

  async function addAndCheck(spanish,russian,expected){
    const [post] = await Promise.all([response('POST'),submit(spanish,russian)])
    assert.equal(post.status(),201)
    const saved = await post.json()
    assert.equal(saved.spanish,spanish)
    assert.equal(saved.russian,russian)
    await page.locator('article').getByText(spanish,{exact:true}).waitFor()
    await progress(expected)
    return saved
  }
  const patio = await addAndCheck('patio','двор','50%')
  const tomorrow = await addAndCheck('mañana','завтра','33%')
  const [refreshed] = await Promise.all([response('GET'),page.reload()])
  assert.equal(refreshed.status(),200)
  assert.deepEqual(await refreshed.json(),[tomorrow,patio,{...word,learned:true}])
  await progress('33%')
  await page.screenshot({path:'preview.png',fullPage:true})
  await page.getByLabel('Поиск').fill('ДОВ')
  await visible('confiar')
  assert.equal(await page.locator('article').count(),1)
  await page.getByText('Учу',{exact:true}).click()
  await visible('Ничего не найдено')
  console.log('Validation 400, cards, PATCH, search and filter OK')
  const stopped = once(server,'exit')
  server.kill()
  await stopped
  await submit('pedir','просить')
  await visible('Не удалось добавить')
  assert.equal(await page.getByText('pedir',{exact:true}).count(),0)
  await page.reload()
  await visible('Не удалось загрузить')
  server=start(api)
  await ready(endpoint,server)
  await page.getByText('Обновить список').click()
  await visible('¡Hola!')
  await submit('pedir','просить')
  await visible('pedir')
  console.log('Offline POST, GET error, restart and retry OK')
} finally {
  server.kill()
  vite.kill()
  await browser.close()
}
