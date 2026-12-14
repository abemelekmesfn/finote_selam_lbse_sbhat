import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import './styles.css'

const api = axios.create({ baseURL: 'https://finote-selam-lbse-sbhat.onrender.com/api/' })
const today = () => new Date().toISOString().slice(0, 10)

function App() {
  const [unlocked, setUnlocked] = useState(sessionStorage.getItem('finote_unlocked') === '1')
  const [password, setPassword] = useState('')
  const [lockError, setLockError] = useState(false)
  const [tab, setTab] = useState('issue')
  const [categories, setCategories] = useState([])
  const [roles, setRoles] = useState([])
  const [items, setItems] = useState([])
  const [loans, setLoans] = useState([])
  const [history, setHistory] = useState([])
  const [photo, setPhoto] = useState(null)
  const [selected, setSelected] = useState([])
  const [toast, setToast] = useState('')
  const [returning, setReturning] = useState(null)
  const [returns, setReturns] = useState([])
  const [filters, setFilters] = useState({ picker: '', category: 'ALL', active: '', code: '', status: 'ALL', history: '' })
  const [issue, setIssue] = useState({ servantName: '', servantRole: '', servantPhone: '', expectedReturn: today(), note: '' })
  const [single, setSingle] = useState({ category: '', code: '', desc: '' })
  const [batch, setBatch] = useState({ category: '', prefix: '', start: 1, end: 10, pad: 3, desc: '' })
  const [newCategory, setNewCategory] = useState({ name: '', prefix: '' })
  const [newRole, setNewRole] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoForm, setPhotoForm] = useState({ title: '', description: '' })

  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2800) }
  const load = async () => {
    const [cats, rs, its, ls, hs, ps] = await Promise.all([
      api.get('categories/'), api.get('roles/'), api.get('items/'), api.get('loans/'), api.get('history/'), api.get('photos/')
    ])
    setCategories(cats.data); setRoles(rs.data); setItems(its.data); setLoans(ls.data); setHistory(hs.data); setPhoto(ps.data[0] || null)
  }
  useEffect(() => { if (unlocked) load().catch(() => notify('ከመረጃ ባክነት ጋር መገናኘት አልተቻለም')) }, [unlocked])

  const unlock = async (event) => {
    event.preventDefault()
    try { const result = await api.post('unlock/', { password }); if (result.data.unlocked) { sessionStorage.setItem('finote_unlocked', '1'); setUnlocked(true); setLockError(false) } }
    catch (error) { setPassword(''); setLockError(error.response?.status === 401); if (!error.response) notify('የመረጃ ባክነት አገልጋይ አልተገኘም') }
  }

  const available = items.filter(i => i.status === 'AVAILABLE')
  const overdue = loans.filter(l => l.expected_return < today()).length
  const stats = {
    total: items.length,
    available: available.length,
    issued: items.filter(i => i.status === 'ISSUED').length,
    overdue,
    care: items.filter(i => i.status === 'LAUNDRY' || i.status === 'REPAIR').length,
  }

  const addCategory = async (event) => {
    event.preventDefault(); let prefix = newCategory.prefix.trim().toUpperCase(); if (prefix && !prefix.endsWith('-')) prefix += '-'
    await api.post('categories/', { name: newCategory.name.trim(), prefix }); setNewCategory({ name: '', prefix: '' }); notify('ዓይነት ተጨምሯል'); load()
  }
  const deleteCategory = async (category) => {
    try { await api.delete(`categories/${category.id}/`); notify('ዓይነት ተሰርዟል'); load() } catch { notify('በዚህ ዓይነት ኮዶች ስላሉ መሰረዝ አይቻልም') }
  }
  const addRole = async (event) => { event.preventDefault(); await api.post('roles/', { name: newRole.trim() }); setNewRole(''); notify('ማዕረግ ተጨምሯል'); load() }

  const addSingle = async (event) => {
    event.preventDefault(); const code = single.code.trim().toUpperCase()
    try { await api.post('items/', { code, category: Number(single.category), description: single.desc || categories.find(c => c.id === Number(single.category))?.name, status: 'AVAILABLE' }); setSingle({ ...single, code: '', desc: '' }); notify(`ኮድ «${code}» ተመዝግቧል`); load() }
    catch { notify('ኮዱ ቀድሞ ተመዝግቧል ወይም መረጃው ልክ አይደለም') }
  }
  const addBatch = async (event) => {
    event.preventDefault(); try { const r = await api.post('items/batch/', { category: Number(batch.category), prefix: batch.prefix, start: Number(batch.start), end: Number(batch.end), pad: Number(batch.pad), description: batch.desc }); notify(`${r.data.added} ኮዶች ተመዝግበዋል`); load() } catch (e) { notify(e.response?.data?.detail || 'የተከታታይ ኮዶች መመዝገብ አልተቻለም') }
  }

  const toggleCode = (code) => setSelected(v => v.includes(code) ? v.filter(c => c !== code) : [...v, code])
  const issueItems = async (event) => {
    event.preventDefault(); if (!selected.length) return notify('እባክዎ ቢያንስ አንድ ኮድ ይምረጡ')
    try { await api.post('loans/', { servant_name: issue.servantName, role: issue.servantRole, servant_phone: issue.servantPhone, expected_return: issue.expectedReturn, note: issue.note, codes: selected }); const issuedCount = selected.length; setSelected([]); setIssue({ servantName: '', servantRole: '', servantPhone: '', expectedReturn: today(), note: '' }); notify(`${issuedCount} ኮዶች ተሰጥተዋል`); load() } catch (e) { notify(e.response?.data?.detail || 'ኮዶችን መስጠት አልተቻለም') }
  }

  const openReturn = (loan) => { setReturning(loan); setReturns(loan.codes.map(code => ({ code, status: 'AVAILABLE', note: '' }))) }
  const confirmReturn = async (event) => {
    event.preventDefault(); await api.post(`loans/${returning.id}/return_items/`, { returns }); setReturning(null); notify('የተመለሱ ኮዶች በትክክል ተመዝግበዋል'); load()
  }

  const savePhoto = async () => {
    if (!photoFile) return notify('እባክዎ መጀመሪያ ፎቶ ይምረጡ')
    const form = new FormData(); form.append('title', photoForm.title || 'የተቀመጠ ፎቶ'); form.append('description', photoForm.description || 'የተጫነ ፎቶ'); form.append('image', photoFile)
    await api.post('photos/', form, { headers: { 'Content-Type': 'multipart/form-data' } }); setPhotoFile(null); notify('ፎቶው ተቀምጧል'); load()
  }

  const pickerItems = useMemo(() => available.filter(i => (filters.category === 'ALL' || i.category_name === filters.category) && (`${i.code} ${i.category_name} ${i.description}`.toLowerCase().includes(filters.picker.toLowerCase()))), [available, filters])

  if (!unlocked) return <div id="lockScreen"><form className="lock-card" onSubmit={unlock}><div className="lock-icon">🔒</div><h2>የኮ/ደ/ብ/ቅ/ሥላሴ ካቴድራል ፍኖተ ሰላም ሰንበት ት/ቤት</h2><p>ለመግባት የይለፍ ቃል ያስገቡ</p>{lockError && <div className="lock-error">የይለፍ ቃሉ የተሳሳተ ነው። እንደገና ይሞክሩ።</div>}<input className="lock-input" type="password" inputMode="numeric" value={password} onChange={e => setPassword(e.target.value)} required /><button className="btn-primary" style={{ width: '100%' }}>🔓 ግባ</button></form></div>

  return <>
    <header><div className="header-inner"><div className="brand-text"><h1>የኮ/ደ/ብ/ቅ/ሥላሴ ካቴድራል ፍኖተ ሰላም ሰንበት ት/ቤት</h1><p>የልብሰ ስብሐት እና ንዋየ ቅድሳት መቆጣጠሪያ (በመለያ ኮድ)</p></div><div className="header-actions"><button className="btn-outline-light btn-sm" onClick={() => { sessionStorage.removeItem('finote_unlocked'); setUnlocked(false) }}>🔒 ቆልፍ</button><button className="btn-light btn-sm" onClick={() => window.print()}>🖨️ ሪፖርት አትም</button></div></div></header>
    <div className="container">
      {photo && <div className="showcase-banner"><img src={photo.image} alt="የተጫነ ፎቶ" /><div className="showcase-caption"><h2>{photo.title}</h2><p>{photo.description}</p></div></div>}
      <div className="stats-grid"><div className="stat-card"><div className="stat-label">ጠቅላላ የተመዘገቡ ኮዶች</div><div className="stat-value">{stats.total}</div></div><div className="stat-card green"><div className="stat-label">ዝግጁ / በክፍል ያሉ</div><div className="stat-value">{stats.available}</div></div><div className="stat-card blue-out"><div className="stat-label">በአገልጋዮች እጅ ያሉ</div><div className="stat-value">{stats.issued}</div></div><div className="stat-card red"><div className="stat-label">ጊዜ ያለፈባቸው</div><div className="stat-value">{stats.overdue}</div></div><div className="stat-card amber"><div className="stat-label">እጥበት / ጥገና የሚፈልጉ</div><div className="stat-value">{stats.care}</div></div></div>
      <div className="tabs"><button className={`tab-btn ${tab === 'issue' ? 'active' : ''}`} onClick={() => setTab('issue')}>📤 በኮድ መስጫ እና መቀበያ</button><button className={`tab-btn ${tab === 'codes' ? 'active' : ''}`} onClick={() => setTab('codes')}>🏷️ የኮድ መዝግብ</button><button className={`tab-btn ${tab === 'types' ? 'active' : ''}`} onClick={() => setTab('types')}>⚙️ ዓይነቶች፣ ማዕረጋት እና ፎቶ</button><button className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>📜 የአመላለስ ታሪክ</button></div>

      {tab === 'issue' && <><div className="card"><div className="card-header"><div className="card-title">📤 በልዩ መለያ ኮድ ልብሰ ስብሐት / ንዋየ ቅድሳት ስጥ</div></div><form onSubmit={issueItems}><div className="form-grid"><div className="form-group"><label>የአገልጋዩ ሙሉ ስም *</label><input value={issue.servantName} onChange={e => setIssue({...issue, servantName: e.target.value})} required /></div><div className="form-group"><label>ማዕረግ / የአገልግሎት ክፍል *</label><input list="roles" value={issue.servantRole} onChange={e => setIssue({...issue, servantRole: e.target.value})} required /><datalist id="roles">{roles.map(r => <option key={r.id} value={r.name} />)}</datalist></div><div className="form-group"><label>ስልክ ቁጥር</label><input value={issue.servantPhone} onChange={e => setIssue({...issue, servantPhone: e.target.value})} /></div><div className="form-group"><label>የሚመለስበት ቀን *</label><input type="date" value={issue.expectedReturn} onChange={e => setIssue({...issue, expectedReturn: e.target.value})} required /></div></div><div className="code-picker-box"><div style={{display:'flex',justifyContent:'space-between',flexWrap:'wrap'}}><strong>ዝግጁ የሆኑ ኮዶችን ይምረጡ</strong><span className="badge badge-issued">{selected.length} ኮድ ተመርጧል</span></div><div className="form-grid" style={{marginTop:10}}><input placeholder="በኮድ ወይም በዓይነት ፈልግ" value={filters.picker} onChange={e => setFilters({...filters,picker:e.target.value})} /><select value={filters.category} onChange={e => setFilters({...filters,category:e.target.value})}><option value="ALL">ሁሉም ዓይነቶች</option>{categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div><div className="code-chips">{pickerItems.map(i => <div key={i.id} className={`code-chip ${selected.includes(i.code) ? 'selected' : ''}`} onClick={() => toggleCode(i.code)}>{i.code} ({i.category_name})</div>)}</div></div><div className="form-group" style={{marginTop:12}}><label>ማስታወሻ</label><input value={issue.note} onChange={e => setIssue({...issue,note:e.target.value})} /></div><div style={{marginTop:16,display:'flex',gap:10}}><button className="btn-primary">✅ የተመረጡ ኮዶችን ስጥ</button><button type="button" className="btn-secondary" onClick={() => setSelected([])}>ምርጫ አጽዳ</button></div></form></div>
      <div className="card"><div className="card-header"><div className="card-title">📋 በአገልጋዮች እጅ ያሉ ኮዶች</div><input placeholder="ፈልግ" value={filters.active} onChange={e => setFilters({...filters,active:e.target.value})} style={{maxWidth:260}} /></div><div className="table-wrap"><table><thead><tr><th>አገልጋይ</th><th>ማዕረግ</th><th>ስልክ</th><th>ኮዶች</th><th>የወጣበት ቀን</th><th>የሚመለስበት ቀን</th><th>ሁኔታ</th><th>ድርጊት</th></tr></thead><tbody>{loans.filter(l => `${l.servant_name} ${l.servant_phone} ${l.codes.join(' ')}`.toLowerCase().includes(filters.active.toLowerCase())).map(l => <tr key={l.id} className={l.expected_return < today() ? 'overdue-row' : ''}><td><strong>{l.servant_name}</strong></td><td>{l.role}</td><td>{l.servant_phone || '-'}</td><td>{l.codes.map(c => <span className="code-tag" key={c}>{c}</span>)}</td><td>{l.issued_date}</td><td>{l.expected_return}</td><td>{l.expected_return < today() ? <span className="badge badge-overdue">⚠️ ጊዜው አልፏል</span> : <span className="badge badge-issued">በአገልግሎት ላይ</span>}</td><td><button className="btn-success btn-sm" onClick={() => openReturn(l)}>📥 ተመልሷል</button></td></tr>)}</tbody></table></div></div></>}

      {tab === 'codes' && <><div className="card"><div className="card-header"><div className="card-title">➕ አዲስ ኮድ መዝግብ</div></div><form onSubmit={addSingle} className="form-grid"><div className="form-group"><label>ዓይነት</label><select value={single.category} onChange={e => setSingle({...single,category:e.target.value})} required><option value="">ይምረጡ</option>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></div><div className="form-group"><label>የተለጠፈው ልዩ ኮድ</label><input value={single.code} onChange={e => setSingle({...single,code:e.target.value})} required /></div><div className="form-group"><label>መግለጫ</label><input value={single.desc} onChange={e => setSingle({...single,desc:e.target.value})} /></div><div><button className="btn-success">💾 ኮድ መዝግብ</button></div></form><hr style={{margin:'16px 0',border:'none',borderTop:'1px solid #e2e8f0'}} /><form onSubmit={addBatch} className="form-grid"><div className="form-group"><label>ዓይነት</label><select value={batch.category} onChange={e => { const c=categories.find(x=>x.id===Number(e.target.value)); setBatch({...batch,category:e.target.value,prefix:c?.prefix||''}) }} required><option value="">ይምረጡ</option>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></div><div className="form-group"><label>Prefix</label><input value={batch.prefix} onChange={e => setBatch({...batch,prefix:e.target.value})} required /></div><div className="form-group"><label>መጀመሪያ</label><input type="number" value={batch.start} onChange={e=>setBatch({...batch,start:e.target.value})} /></div><div className="form-group"><label>መጨረሻ</label><input type="number" value={batch.end} onChange={e=>setBatch({...batch,end:e.target.value})} /></div><div className="form-group"><label>Digits</label><select value={batch.pad} onChange={e=>setBatch({...batch,pad:e.target.value})}><option value="3">3</option><option value="2">2</option><option value="4">4</option></select></div><div className="form-group"><label>መግለጫ</label><input value={batch.desc} onChange={e=>setBatch({...batch,desc:e.target.value})} /></div><div><button className="btn-success">📦 በተከታታይ ኮዶችን መዝግብ</button></div></form></div>
      <div className="card"><div className="card-header"><div className="card-title">🏷️ የተመዘገቡ ኮዶች ዝርዝር</div><div style={{display:'flex',gap:8}}><input placeholder="ፈልግ" value={filters.code} onChange={e=>setFilters({...filters,code:e.target.value})} /><select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}><option value="ALL">ሁሉም</option><option value="AVAILABLE">ዝግጁ</option><option value="ISSUED">ወጥቷል</option><option value="LAUNDRY">እጥበት</option><option value="REPAIR">ጥገና</option></select></div></div><div className="table-wrap"><table><thead><tr><th>ኮድ</th><th>ዓይነት</th><th>መግለጫ</th><th>ሁኔታ</th><th>ማስታወሻ</th><th>ድርጊት</th></tr></thead><tbody>{items.filter(i=>(filters.status==='ALL'||i.status===filters.status)&&`${i.code} ${i.category_name} ${i.description}`.toLowerCase().includes(filters.code.toLowerCase())).map(i=><tr key={i.id}><td><span className="code-tag">{i.code}</span></td><td>{i.category_name}</td><td>{i.description}</td><td><StatusBadge status={i.status}/></td><td>{i.note||'-'}</td><td>{(i.status==='LAUNDRY'||i.status==='REPAIR')&&<button className="btn-success btn-sm" onClick={async()=>{await api.post(`items/${i.id}/ready/`);load()}}>ዝግጁ አድርግ</button>} {i.status!=='ISSUED'&&<button className="btn-danger btn-sm" onClick={async()=>{await api.delete(`items/${i.id}/`);load()}}>ሰርዝ</button>}</td></tr>)}</tbody></table></div></div></>}

      {tab === 'types' && <div><div className="card"><div className="card-header"><div className="card-title">🖼️ ፎቶ ማስገቢያ</div></div><div className="form-grid"><input type="file" accept="image/*" onChange={e=>setPhotoFile(e.target.files[0])}/><input placeholder="የፎቶው ርዕስ" value={photoForm.title} onChange={e=>setPhotoForm({...photoForm,title:e.target.value})}/><input placeholder="አጭር መግለጫ" value={photoForm.description} onChange={e=>setPhotoForm({...photoForm,description:e.target.value})}/></div><button className="btn-primary" style={{marginTop:12}} onClick={savePhoto}>💾 ፎቶውን አስቀምጥ</button></div><div className="card"><div className="card-title" style={{marginBottom:12}}>👔 የልብሰ ስብሐት / ንዋየ ቅድሳት ዓይነቶች</div><form onSubmit={addCategory} style={{display:'flex',gap:8,marginBottom:12}}><input placeholder="ዓይነት" value={newCategory.name} onChange={e=>setNewCategory({...newCategory,name:e.target.value})} required /><input placeholder="Prefix" value={newCategory.prefix} onChange={e=>setNewCategory({...newCategory,prefix:e.target.value})} /><button className="btn-primary">➕ ጨምር</button></form>{categories.map(c=><div key={c.id} style={{display:'flex',justifyContent:'space-between',padding:'8px 10px',borderBottom:'1px solid #f1f5f9'}}><span><strong>{c.name}</strong> {c.prefix&&<span className="code-tag">{c.prefix}</span>}</span><button className="btn-danger btn-sm" onClick={()=>deleteCategory(c)}>ሰርዝ</button></div>)}</div><div className="card"><div className="card-title" style={{marginBottom:12}}>⛪ የአገልጋዮች ማዕረግ / ክፍሎች</div><form onSubmit={addRole} style={{display:'flex',gap:8,marginBottom:12}}><input value={newRole} onChange={e=>setNewRole(e.target.value)} required /><button className="btn-primary">➕ ጨምር</button></form>{roles.map(r=><div key={r.id} style={{display:'flex',justifyContent:'space-between',padding:'8px 10px',borderBottom:'1px solid #f1f5f9'}}><strong>{r.name}</strong><button className="btn-danger btn-sm" onClick={async()=>{await api.delete(`roles/${r.id}/`);load()}}>ሰርዝ</button></div>)}</div></div><div className="card"><div className="card-header"><div className="card-title">💾 መረጃ ማስቀመጫ (Backup & Restore)</div></div><p style={{color:'var(--muted)',marginBottom:12}}>መረጃዎ በPostgreSQL ውስጥ ይቀመጣል።</p><button className="btn-primary" onClick={async()=>{const [cats,rs,its,ls,hs,ps]=await Promise.all([api.get('categories/'),api.get('roles/'),api.get('items/'),api.get('loans/'),api.get('history/'),api.get('photos/')]); const json = JSON.stringify({ cats: cats.data, rs: rs.data, its: its.data, ls: ls.data, hs: hs.data, ps: ps.data }); const blob = new Blob([json], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `finote_backup_${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url); notify('መረጃዎ በተ成功保存') }}>📥 መረጃ ይዘው ይውረዱ</button></div>
      {tab === 'history' && <div className="card"><div className="card-header"><div className="card-title">📜 የተመለሱ ኮዶች እና የአመላለስ ታሪክ</div><input placeholder="ፈልግ" value={filters.history} onChange={e=>setFilters({...filters,history:e.target.value})} /></div><div className="table-wrap"><table><thead><tr><th>አገልጋይ</th><th>ማዕረግ</th><th>ኮድ</th><th>የወጣበት ቀን</th><th>የተመለሰበት ቀን</th><th>ሁኔታ</th><th>ማስታወሻ</th></tr></thead><tbody>{history.filter(h=>`${h.servant_name} ${h.code} ${h.note}`.toLowerCase().includes(filters.history.toLowerCase())).map(h=><tr key={h.id}><td><strong>{h.servant_name}</strong></td><td>{h.servant_role}</td><td><span className="code-tag">{h.code}</span></td><td>{h.issued_date}</td><td>{h.returned_date}</td><td><StatusBadge status={h.return_status}/></td><td>{h.note||'-'}</td></tr>)}</tbody></table></div></div>}
    </div>

    {returning && <div className="modal-backdrop"><div className="modal"><div className="modal-header"><div style={{fontWeight:800}}>📥 ከ«{returning.servant_name}» የሚመለሱ ኮዶች</div><button className="btn-secondary btn-sm" onClick={()=>setReturning(null)}>✕</button></div><form onSubmit={confirmReturn}>{returns.map((r,index)=><div key={r.code} style={{border:'1px solid #e2e8f0',borderRadius:9,padding:12,marginBottom:10}}><span className="code-tag">{r.code}</span><div className="form-grid" style={{marginTop:8}}><div className="form-group"><label>ሁኔታ</label><select value={r.status} onChange={e=>setReturns(v=>v.map((x,i)=>i===index?{...x,status:e.target.value}:x))}><option value="AVAILABLE">✅ ንጹህ / ዝግጁ</option><option value="LAUNDRY">🧼 እጥበት ያስፈልገዋል</option><option value="REPAIR">🔧 ጥገና ያስፈልገዋል</option></select></div><div className="form-group"><label>ማስታወሻ</label><input value={r.note} onChange={e=>setReturns(v=>v.map((x,i)=>i===index?{...x,note:e.target.value}:x))}/></div></div></div>)}<div style={{display:'flex',justifyContent:'flex-end',gap:10}}><button type="button" className="btn-secondary" onClick={()=>setReturning(null)}>ሰርዝ</button><button className="btn-success">✅ መመለሱን አረጋግጥ</button></div></form></div></div>}
    {toast && <div className="toast" style={{bottom:20,right:20}}>{toast}</div>}
  </>
}

function StatusBadge({ status }) {
  if (status === 'AVAILABLE') return <span className="badge badge-available">ዝግጁ / በክፍል</span>
  if (status === 'ISSUED') return <span className="badge badge-issued">ወጥቷል</span>
  if (status === 'LAUNDRY') return <span className="badge badge-laundry">🧼 እጥበት ላይ</span>
  if (status === 'REPAIR') return <span className="badge badge-repair">🔧 ጥገና ላይ</span>
  return <span className="badge">{status}</span>
}

export default App
