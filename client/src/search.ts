export type Word = {id:string, spanish:string, russian:string, learned:boolean}
export const filters = ['Все','Учу','Выучено'] as const
export type Filter = typeof filters[number]

export function select(words:Word[], query:string, filter:Filter){
  const needle = query.trim().toLowerCase()
  return words.filter(word =>
    (filter === 'Все' || word.learned === (filter === 'Выучено')) &&
    [word.spanish,word.russian].some(text => text.toLowerCase().includes(needle))
  )
}
