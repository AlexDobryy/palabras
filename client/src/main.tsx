import { useState, useEffect, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { filters, select, type Word, type Filter } from './search'
import './style.css'

async function request<T>(path='', method='GET', data?:object):Promise<T>{
  const response = await fetch('/api/words'+path,{
    method, cache:'no-store', signal:AbortSignal.timeout(8000),
    headers:data ? {'Content-Type':'application/json'} : undefined,
    body:JSON.stringify(data)
  })
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}

function Form({disabled, save}:{disabled:boolean,save:(es:string,ru:string)=>Promise<boolean>}){
  const [es,setEs] = useState('')
  const [ru,setRu] = useState('')
  const [error,setError] = useState('')
  const first = useRef<HTMLInputElement>(null)

  async function submit(event:FormEvent){
    event.preventDefault()
    if (!es.trim() || !ru.trim()) {
      setError('Введи слово и перевод. Пробелов недостаточно.')
      return
    }
    setError('')
    if (await save(es.trim(),ru.trim())){
      setEs('')
      setRu('')
      requestAnimationFrame(()=>first.current?.focus())
    }
  }

  return <form onSubmit={submit} onChange={()=>setError('')}>
    <fieldset disabled={disabled}>
      <label>На испанском<input ref={first} lang="es" maxLength={100} value={es} placeholder="Например, confiar" onChange={e=>setEs(e.target.value)}/></label>
      <label>Перевод<input maxLength={100} value={ru} placeholder="Доверять" onChange={e=>setRu(e.target.value)}/></label>
      <button className="primary">＋ Добавить</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>
}

function Card({word,disabled,toggle}:{word:Word,disabled:boolean,toggle:()=>void}){
  const [back,flip] = useState(false)
  return <article>
    <button className="face" onClick={()=>flip(!back)}>
      <small>{back?'RU · Перевод':'ES · Испанский'} <span aria-hidden>↻</span></small>
      <strong key={String(back)} lang={back?'ru':'es'}>{back?word.russian:word.spanish}</strong>
      <em>{back?'Показать слово':'Показать перевод'}</em>
    </button>
    <button className="mark" disabled={disabled} aria-pressed={word.learned} onClick={toggle}>
      {word.learned?'✓ Выучено':'○ Отметить как выученное'}
    </button>
  </article>
}

function WordList({words,busy,toggle}:{words:Word[],busy:boolean,toggle:(word:Word)=>void}){
  if (!words.length) return <p className="empty">Ничего не найдено. Измени запрос или фильтр.</p>
  return <section className="cards">{words.map(word=>
    <Card key={word.id} word={word} disabled={busy} toggle={()=>toggle(word)}/>
  )}</section>
}

function App(){
  const [words,setWords] = useState<Word[]>([])
  const [status,setStatus] = useState<'loading'|'ready'|'failed'>('loading')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [query,search] = useState('')
  const [filter,setFilter] = useState<Filter>('Все')
  const done = words.filter(w=>w.learned).length
  const percent = words.length ? Math.round(done/words.length*100) : 0

  async function load(){
    setStatus('loading')
    setError('')
    try {
      setWords(await request<Word[]>())
      setStatus('ready')
    } catch {
      setWords([])
      setStatus('failed')
      setError('Не удалось загрузить словарь. Проверь подключение к серверу.')
    }
  }
  useEffect(()=>{void load()},[])

  async function save(spanish:string,russian:string){
    setBusy(true)
    setError('')
    try {
      const created = await request<Word>('','POST',{spanish,russian})
      setWords(old=>[created,...old])
      search('')
      setFilter('Все')
      return true
    } catch {
      setError('Не удалось добавить слово. Обнови список и попробуй снова.')
      return false
    } finally {setBusy(false)}
  }

  async function toggle(word:Word){
    setBusy(true)
    setError('')
    try {
      const updated = await request<Word>('/'+word.id,'PATCH',{learned:!word.learned})
      setWords(old=>old.map(w=>w.id===updated.id ? updated : w))
    } catch {
      setError('Не удалось изменить отметку. Обнови список.')
    } finally {setBusy(false)}
  }

  return <main>
    <header><b><i>Ñ</i> Palabras</b> Испанский → Русский</header>
    <div className="hero">
      <div><h1>Мой словарь</h1>Выучено {done} из {words.length}<progress value={done} max={words.length||1}/></div>
      <div className="score">{percent}%</div>
    </div>
    <Form disabled={busy || status!=='ready'} save={save}/>
    {error && <p role="alert">{error} <button disabled={busy} onClick={load}>Обновить список</button></p>}
    {status==='loading' && <p role="status">Загружаем слова…</p>}
    {status==='ready' && (words.length ? <>
      <nav><input type="search" aria-label="Поиск" placeholder="Поиск по слову или переводу" value={query} onChange={e=>search(e.target.value)}/>
        <div>{filters.map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
      </nav>
      <WordList words={select(words,query,filter)} busy={busy} toggle={toggle}/>
    </> : <div className="empty"><h2>¡Hola!</h2>Добавь первую пару слов, чтобы начать тренировку.</div>)}
    <footer>Слова хранятся в памяти до перезапуска сервера.</footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
