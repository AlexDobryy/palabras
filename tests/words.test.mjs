import test from 'node:test'
import assert from 'node:assert/strict'
import { Collection } from '../server/src/collection.ts'
import { select } from '../client/src/search.ts'

test('reject invalid values without changing existing list',()=>{
  const db = new Collection()
  const first = db.add({spanish:' confiar ',russian:' доверять '})
  assert.equal(first.spanish,'confiar')
  for(const value of ['', ' ', '\t', null, 2, 'x'.repeat(101)]){
    assert.equal(db.add({spanish:value,russian:'слово'}),null)
    assert.equal(db.add({spanish:'hola',russian:value}),null)
  }
  assert.deepEqual(db.list(),[first])
})
test('newest first, stable status, fresh instance empty',()=>{
  const db = new Collection()
  const a = db.add({spanish:'patio',russian:'двор'})
  const b = db.add({spanish:'pedir',russian:'просить'})
  assert.deepEqual(db.list(),[b,a])
  db.update(a.id,true)
  assert.equal(db.list()[1].learned,true)
  assert.deepEqual(new Collection().list(),[])
})
test('bilingual search combined with status',()=>{
  const words = [{spanish:'mañana',russian:'завтра',learned:true}]
  assert.deepEqual(select(words,' MAÑ ','Все'),words)
  assert.deepEqual(select(words,'ЗАВ','Выучено'),words)
  assert.deepEqual(select(words,'','Учу'),[])
})
