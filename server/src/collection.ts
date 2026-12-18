import { randomUUID } from 'node:crypto'

export type Word = {id:string, spanish:string, russian:string, learned:boolean}

function clean(value:unknown){
  if (typeof value !== 'string') return ''
  const text = value.trim()
  return text.length <= 100 ? text : ''
}

export class Collection {
  private words: Word[] = []

  list(){ return this.words.slice() }

  add(body:Partial<Record<'spanish'|'russian',unknown>> | null){
    const spanish = clean(body?.spanish)
    const russian = clean(body?.russian)
    if (!spanish || !russian) return null
    const word = {id:randomUUID(), spanish, russian, learned:false}
    this.words.unshift(word)
    return word
  }

  update(id:string, learned:boolean){
    const word = this.words.find(item => item.id === id)
    if (word) word.learned = learned
    return word
  }
}
