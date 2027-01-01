import assert from 'node:assert/strict'
import { createDemoServer } from './server.mjs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
let release, delayed, calls=0
const server=createDemoServer({
 checkStatus:async()=>false,
 generate:async prompt=>{
  calls++
  if(prompt.includes('Fictional alpha task')){await delayed;return 'Synthetic alpha result'}
  if(prompt.includes('Fictional beta task'))return null
  return 'Synthetic other result'
 }
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const base='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']})
try {
 for(const viewport of [{width:1280,height:850},{width:360,height:800}]){
  calls=0;delayed=new Promise(resolve=>release=resolve)
  const context=await browser.newContext({viewport}),page=await context.newPage()
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message))
  let mismatch=false
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.origin!==base){external.push(u.origin);return r.abort()}
   if(mismatch&&u.pathname==='/api/process'){mismatch=false;return r.fulfill({json:{role:'Marketing',response:'Unexpected role',source:'mock'}})}
   return r.continue()
  })
  await page.goto(base+'/demo.html')
  await page.locator('#role-marketing').click()
  await page.locator('#input').fill('Fictional alpha task')
  await page.locator('#btn').click()
  for(let i=0;i<100&&calls!==1;i++)await page.waitForTimeout(20)
  assert.equal(calls,1)
  await page.locator('#role-receptionist').click()
  const draftBefore=await page.locator('#input').inputValue()
  await page.locator('#input').fill('Fictional beta task')
  assert.equal(await page.locator('#btn').isDisabled(),true,'no second task while one runs')
  release()
  await page.waitForFunction(()=>!document.querySelector('#btn').disabled)
  const betaBefore=await page.locator('#result').innerText()
  console.log('Other-role draft/result isolation',viewport,draftBefore,betaBefore)
  assert.equal(draftBefore,'','other roles must not inherit the first task draft')
  assert.equal(betaBefore,'Result will appear here...','late response must not overwrite current role')
  await page.locator('#role-marketing').focus()
  await page.locator('#role-marketing').press('Enter')
  assert.equal(await page.locator('#role-marketing').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#input').inputValue(),'Fictional alpha task')
  assert.match(await page.locator('#result').innerText(),/Synthetic alpha result/)
  assert.match(await page.locator('#result').innerText(),/Ollama result/)
  await page.locator('#role-receptionist').focus()
  await page.locator('#role-receptionist').press('Space')
  assert.equal(await page.locator('#role-marketing').getAttribute('aria-pressed'),'false')
  assert.equal(await page.locator('#input').inputValue(),'Fictional beta task')
  await page.locator('#btn').click()
  await page.waitForFunction(()=>document.querySelector('#result').textContent.includes('Static example (no model ran)'))
  assert.equal(calls,2)
  assert.doesNotMatch(await page.locator('#result').innerText(),/— Source:.*qwen|— Source:.*llama/)
  mismatch=true
  await page.locator('#btn').click()
  await page.getByText('Response role, source or result could not be verified.',{exact:false}).waitFor()
  assert.equal(await page.locator('#input').inputValue(),'Fictional beta task')
  assert.equal(calls,2)
  assert.match(await page.locator('#statusText').innerText(),/static examples only/)
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true)
  await page.reload()
  await page.locator('#role-marketing').click()
  assert.equal(await page.locator('#input').inputValue(),'')
  assert.equal(await page.locator('#result').innerText(),'Result will appear here...')
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log('PASS isolated fictional tasks, exclusive processing, accurate source, keyboard roles, reload clears drafts',viewport)
  await context.close()
 }
} finally { await browser.close();await new Promise(resolve=>server.close(resolve)); }
