import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'

const port = Number(process.env.PORT ?? 4413)
const db = new DatabaseSync(process.env.DB_FILE || new URL('./data.sqlite',import.meta.url))
const page = readFileSync(new URL('./index.html',import.meta.url))
const query = sql => db.prepare(sql)
function check(value,message='Invalid request',status=400){
  if(!value) throw Object.assign(new Error(message),{status})
}
function label(value){
  check(typeof value==='string' && value.trim().length && value.length<=60,'Enter a name up to 60 characters.')
  return value.trim()
}
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;')
db.exec(`
CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,subject TEXT,customer TEXT,priority TEXT,
  owner TEXT DEFAULT 'Unassigned',status TEXT DEFAULT 'Open',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages(ticket INTEGER REFERENCES tickets,author TEXT,body TEXT,posted TEXT DEFAULT CURRENT_TIMESTAMP);
`)
if(!query('SELECT id FROM tickets LIMIT 1').get()){
  db.exec(`BEGIN;
    INSERT INTO tickets(subject,customer,priority) VALUES('Missing tracking link','Noor','High'),('Update billing address','Sam','Normal');
    INSERT INTO messages(ticket,author,body) VALUES(1,'Noor','Where can I track order 271?'),(2,'Sam','Can I change the address on my next invoice?');
    COMMIT;`)
}
function snapshot(){
  return {
    tickets:query("SELECT * FROM tickets ORDER BY status='Resolved',priority='High' DESC,id DESC").all(),
    messages:query('SELECT * FROM messages ORDER BY rowid').all()
  }
}
function change({action,id,subject,customer,priority,owner,status,body}){
  const message=(ticket,author)=>{
    check(typeof body==='string' && body.trim().length && body.length<=1500,'Enter a message up to 1,500 characters.')
    query('INSERT INTO messages(ticket,author,body) VALUES(?,?,?)').run(ticket,author,body.trim())
  }
  if(action==='open'){
    check(['High','Normal','Low'].includes(priority))
    const ticket=query('INSERT INTO tickets(subject,customer,priority) VALUES(?,?,?)')
      .run(label(subject),label(customer),priority).lastInsertRowid
    return message(ticket,label(customer))
  }
  check(Number.isInteger(id))
  const ticket=query('SELECT * FROM tickets WHERE id=?').get(id)
  check(ticket,'Unknown ticket.',404)
  if(action==='update'){
    check(['Open','Waiting','Resolved'].includes(status))
    query('UPDATE tickets SET owner=?,status=? WHERE id=?').run(label(owner),status,id)
  }else{
    check(action==='reply')
    check(ticket.status!=='Resolved','Reopen this ticket before replying.',409)
    message(id,ticket.owner==='Unassigned'?'Support':ticket.owner)
  }
}

export const server = createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  try {
    const host='127.0.0.1:'+server.address().port
    check(req.headers.host===host, 'Use the printed local URL.',403)
    if(req.url==='/' && req.method==='GET'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
      return res.end(page)
    }
    res.setHeader('Content-Type','application/json')
    check(req.url==='/api','Unknown route',404)
    if(req.method==='POST'){
      check(!req.headers.origin || req.headers.origin==='http://'+host,'Invalid origin',403)
      check(req.headers['content-type']==='application/json','Expected JSON',415)
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        raw+=chunk
        check(raw.length<=8192,'Request too large',413)
      }
      let body
      try { body=JSON.parse(raw) } catch { check(false) }
      check(body && typeof body==='object')
      db.exec('BEGIN IMMEDIATE')
      try {
        change(body)
        db.exec('COMMIT')
      } catch(error){
        db.exec('ROLLBACK')
        throw error
      }
    } else check(req.method==='GET','Unsupported method',405)
    res.end(JSON.stringify(snapshot()))
  } catch(error){
    res.statusCode=error.status || 500
    res.end(JSON.stringify({error:error.status?error.message:'Database unavailable'}))
  }
})
server.listen(port,'127.0.0.1')
await once(server,'listening')
console.log('http://127.0.0.1:'+server.address().port)
server.on('close',()=>db.close())
