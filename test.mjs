import assert from 'node:assert/strict'
import test from 'node:test'
process.env.PORT='0'
process.env.DB_FILE=':memory:'
const {server}=await import('./server.mjs')
const url='http://127.0.0.1:'+server.address().port
async function request(body,status=200){
  const response=await fetch(url+'/api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  assert.equal(response.status,status)
  return response.json()
}
test('Local API and database',async t=>{
  t.after(()=>server.close())
  const page=await (await fetch(url)).text()
  new Function(page.split('<script>')[1].split('</script>')[0])
  await request({},400)
  const ticket={action:'open',customer:'Sample',subject:'Refund',priority:'High',body:'Hello'}
  await request({...ticket,body:' '},400)
  assert.equal((await request()).tickets.length,2)
  const id=(await request(ticket)).tickets[0].id
  const update={action:'update',id,owner:'Ali',status:'Waiting'}
  await request(update)
  const reply={action:'reply',id,body:'Checking'}
  const result=await request(reply)
  assert.equal(result.messages.at(-1).author,'Ali')
  await request({...update,status:'Resolved'})
  await request(reply,409)
  await request({...update,status:'Open'})
  await request(reply)
})
