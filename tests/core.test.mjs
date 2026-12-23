import test from 'node:test'
import assert from 'node:assert/strict'
import {issue, verify, geometry, filename, duration, parseCode} from '../src/core.mjs'

const key = await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign','verify'])
const now = 1800000000000
const hour = 3600000
test('hours and days are positive whole numbers', () => {
  assert.equal(duration(3,'h'),3*hour)
  assert.equal(duration(5,'d'),120*hour)
  for(const n of [0,-1,0.5,NaN,Infinity]) assert.throws(()=>duration(n,'d'))
  assert.throws(()=>duration(1,'x'))
})
test('signed code, expiry, clock, paste and tampering', async () => {
  const code = await issue(key.privateKey,2,'h',now)
  assert.equal(parseCode('您的密钥：'+code+'\n请保存'),code)
  assert.equal(parseCode('https://example.org/#k='+code),code)
  assert.equal(await verify(key.publicKey,code,now+hour), now+2*hour)
  await assert.rejects(verify(key.publicKey,code,now+2*hour),/到期/)
  await assert.rejects(verify(key.publicKey,code,now-hour),/时间/)
  await assert.rejects(verify(key.publicKey,code.slice(0,-5)+'!aaaa',now))
  const other = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
  await assert.rejects(verify(other.publicKey,code,now))
  await assert.rejects(verify(key.publicKey,code.replace('.2.','.3.'),now))
})
test('resize, center crop and padding', () => {
  assert.deepEqual(geometry(1200,600,800,800,'crop'),[800,800,-400,0,1600,800])
  assert.deepEqual(geometry(1200,600,800,800,'pad'),[800,800,0,200,800,400])
  assert.deepEqual(geometry(1200,600,800,0,'width'),[800,400,0,0,800,400])
  assert.deepEqual(geometry(300,600,1000,1000,'original'),[300,600,0,0,300,600])
  assert.throws(()=>geometry(1200,600,0,0,'crop'))
})
test('portable unique names',()=>{
  const names = new Set()
  assert.equal(filename('照片.JPEG','',1,'jpg',names),'照片.jpg')
  assert.equal(filename('照片.png','',2,'jpg',names),'照片-2.jpg')
  assert.equal(filename('test.png','图册',3,'png',names),'图册-003.png')
  assert.doesNotMatch(filename('t.png','../:x',4,'png',names),/[\\/:]/)
})
