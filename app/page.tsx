'use client'
import { useState, useEffect, useCallback } from 'react'

const SUPABASE_URL      = 'https://hklwbvpasiukjxvrrkxb.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrbHdidnBhc2l1a2p4dnJya3hiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MDQyOTcsImV4cCI6MjA5MDM4MDI5N30.EQGlDfMs6HH3PwQ__Oo-Kc8Lzf47gSABUe90ttQWSGg'
const headers = { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' }

type License = { id: number; machine_id: string; customer_name: string; plan: string; is_active: boolean; expire_date: string | null; pc_name: string; os_version: string; created_at: string }

function beToInputDate(be: string): string {
  if (!be) return ''
  try { const [d,m,y] = be.split('/'); return `${parseInt(y)-543}-${m.padStart(2,'0')}-${d.padStart(2,'0')}` } catch { return '' }
}
function dateToBEString(dateInput: string): string {
  if (!dateInput) return ''
  const [y,m,d] = dateInput.split('-')
  return `${d}/${m}/${parseInt(y)+543}`
}
function statusBadge(lic: License) {
  if (!lic.is_active || lic.plan==='pending') return { label:'รอ Approve', color:'#b45309', bg:'#fef3c7', border:'#fcd34d' }
  if (!lic.expire_date) return { label:'Active ∞', color:'#065f46', bg:'#d1fae5', border:'#6ee7b7' }
  const exp = new Date(lic.expire_date.includes('/')?beToInputDate(lic.expire_date):lic.expire_date)
  const daysLeft = Math.floor((exp.getTime()-new Date().getTime())/86400000)
  if (daysLeft<0) return { label:'หมดอายุ', color:'#991b1b', bg:'#fee2e2', border:'#fca5a5' }
  if (daysLeft<30) return { label:`เหลือ ${daysLeft} วัน`, color:'#b45309', bg:'#fef3c7', border:'#fcd34d' }
  return { label:`เหลือ ${daysLeft} วัน`, color:'#065f46', bg:'#d1fae5', border:'#6ee7b7' }
}

export default function AdminPage() {
  const [licenses, setLicenses] = useState<License[]>([])
  const [loading, setLoading]   = useState(true)
  const [filter, setFilter]     = useState<'all'|'pending'|'active'|'expired'>('all')
  const [modal, setModal]       = useState<License|null>(null)
  const [editName, setEditName] = useState('')
  const [editPlan, setEditPlan] = useState('')
  const [editExpire, setEditExpire] = useState('')
  const [saving, setSaving]     = useState(false)
  const [toast, setToast]       = useState('')

  // ===== Add Machine Modal states =====
  const [addModal, setAddModal]           = useState(false)
  const [addName, setAddName]             = useState('')
  const [addMachineId, setAddMachineId]   = useState('')
  const [addPcName, setAddPcName]         = useState('')
  const [addPlan, setAddPlan]             = useState('standard')
  const [addExpire, setAddExpire]         = useState('')
  const [addSaving, setAddSaving]         = useState(false)

  const showToast = (msg: string) => { setToast(msg); setTimeout(()=>setToast(''),3000) }

  const fetchLicenses = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/licenses?select=*&order=created_at.desc`,{headers})
      const data = await res.json()
      setLicenses(Array.isArray(data)?data:[])
    } catch(e){console.error(e)}
    setLoading(false)
  },[])

  useEffect(()=>{fetchLicenses()},[fetchLicenses])

  const openModal = (lic: License) => {
    setModal(lic); setEditName(lic.customer_name||'')
    setEditPlan(lic.plan==='pending'?'standard':lic.plan||'standard')
    setEditExpire(beToInputDate(lic.expire_date||''))
  }

  const saveApprove = async () => {
    if(!modal) return; setSaving(true)
    await fetch(`${SUPABASE_URL}/rest/v1/licenses?id=eq.${modal.id}`,{
      method:'PATCH', headers:{...headers,'Prefer':'return=minimal'},
      body: JSON.stringify({ customer_name:editName, plan:editPlan, is_active:true, expire_date:editExpire?dateToBEString(editExpire):null })
    })
    setSaving(false); setModal(null); showToast('✅ อนุมัติสำเร็จ'); fetchLicenses()
  }

  const toggleActive = async (lic: License) => {
    await fetch(`${SUPABASE_URL}/rest/v1/licenses?id=eq.${lic.id}`,{
      method:'PATCH', headers:{...headers,'Prefer':'return=minimal'},
      body:JSON.stringify({is_active:!lic.is_active})
    })
    showToast(lic.is_active?'🔴 ปิดการใช้งาน':'🟢 เปิดการใช้งาน'); fetchLicenses()
  }

  const deleteLicense = async (lic: License) => {
    if(!confirm(`ลบ ${lic.customer_name}?`)) return
    await fetch(`${SUPABASE_URL}/rest/v1/licenses?id=eq.${lic.id}`,{method:'DELETE',headers})
    showToast('🗑️ ลบแล้ว'); fetchLicenses()
  }

  // ===== Add new machine handler =====
  const resetAddForm = () => {
    setAddName('')
    setAddMachineId('')
    setAddPcName('')
    setAddPlan('standard')
    setAddExpire('')
  }

  const closeAddModal = () => {
    if (addSaving) return
    resetAddForm()
    setAddModal(false)
  }

  const saveNewLicense = async () => {
    const cleanId = addMachineId.trim()
    const cleanName = addName.trim()

    if (!cleanName) { showToast('❌ กรุณากรอกชื่อลูกค้า'); return }
    if (!cleanId)   { showToast('❌ กรุณากรอก Machine ID'); return }

    setAddSaving(true)
    try {
      // Duplicate check
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/licenses?machine_id=eq.${encodeURIComponent(cleanId)}&select=id,customer_name`,
        { headers }
      )
      const existing = await checkRes.json()
      if (Array.isArray(existing) && existing.length > 0) {
        setAddSaving(false)
        showToast(`❌ Machine ID นี้มีอยู่แล้ว (${existing[0].customer_name||'ไม่ระบุชื่อ'})`)
        return
      }

      // Insert
      const res = await fetch(`${SUPABASE_URL}/rest/v1/licenses`, {
        method: 'POST',
        headers: { ...headers, 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          machine_id: cleanId,
          customer_name: cleanName,
          pc_name: addPcName.trim() || null,
          plan: addPlan,
          is_active: true,
          expire_date: addExpire ? dateToBEString(addExpire) : null,
        })
      })

      if (!res.ok) {
        const errText = await res.text()
        setAddSaving(false)
        showToast('❌ บันทึกไม่สำเร็จ: ' + errText.substring(0,80))
        return
      }

      resetAddForm()
      setAddModal(false)
      setAddSaving(false)
      showToast('✅ เพิ่มเครื่องสำเร็จ')
      fetchLicenses()
    } catch (e: any) {
      setAddSaving(false)
      showToast('❌ เกิดข้อผิดพลาด: ' + e.message)
    }
  }

  const pendingCount = licenses.filter(l=>!l.is_active||l.plan==='pending').length
  const filtered = licenses.filter(l=>{
    if(filter==='pending') return !l.is_active||l.plan==='pending'
    if(filter==='active') return l.is_active&&l.plan!=='pending'
    if(filter==='expired'){if(!l.expire_date)return false; const exp=new Date(l.expire_date.includes('/')?beToInputDate(l.expire_date):l.expire_date); return exp<new Date()}
    return true
  })

  const inp: React.CSSProperties = {width:'100%',padding:'9px 12px',background:'#fff',border:'1px solid #d1d5db',borderRadius:8,color:'#111827',fontSize:14,boxSizing:'border-box',outline:'none'}

  const filterBtnStyle = (active: boolean): React.CSSProperties => ({
    padding:'7px 18px', borderRadius:8,
    border: active ? '1px solid #4f46e5' : '1px solid #e5e7eb',
    background: active ? '#4f46e5' : '#fff',
    color: active ? '#fff' : '#6b7280',
    cursor:'pointer', fontSize:13,
    fontWeight: active ? 600 : 400,
    transition:'all .15s'
  })

  return (
    <div style={{minHeight:'100vh',background:'#f5f6fa',color:'#111827'}}>
      {/* Header */}
      <div style={{background:'#fff',borderBottom:'1px solid #e5e7eb',padding:'16px 32px',display:'flex',alignItems:'center',justifyContent:'space-between',boxShadow:'0 1px 3px rgba(0,0,0,0.06)'}}>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <div style={{width:40,height:40,background:'linear-gradient(135deg,#4f46e5,#7c3aed)',borderRadius:10,display:'flex',alignItems:'center',justifyContent:'center',fontSize:15,fontWeight:700,color:'#fff'}}>JW</div>
          <div>
            <div style={{fontSize:17,fontWeight:700,color:'#111827'}}>JW RPA — License Admin</div>
            <div style={{fontSize:12,color:'#6b7280'}}>ระบบจัดการสิทธิ์การใช้งาน</div>
          </div>
        </div>
        <div style={{fontSize:13,color:'#9ca3af'}}>{new Date().toLocaleDateString('th-TH',{year:'numeric',month:'long',day:'numeric'})}</div>
      </div>

      <div style={{padding:'28px 32px'}}>
        {/* Stats */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:16,marginBottom:28}}>
          {[
            {num:licenses.length,label:'เครื่องทั้งหมด',color:'#4f46e5'},
            {num:licenses.filter(l=>l.is_active&&l.plan!=='pending').length,label:'ใช้งานอยู่',color:'#059669'},
            {num:pendingCount,label:'รออนุมัติ',color:'#d97706'},
            {num:licenses.filter(l=>{if(!l.expire_date)return false;const e=new Date(l.expire_date.includes('/')?beToInputDate(l.expire_date):l.expire_date);return e<new Date()}).length,label:'หมดอายุ',color:'#dc2626'},
          ].map((s,i)=>(
            <div key={i} style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:12,padding:'20px 24px',boxShadow:'0 1px 3px rgba(0,0,0,0.06)'}}>
              <div style={{fontSize:10,fontWeight:600,color:s.color,textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>{s.label}</div>
              <div style={{fontSize:36,fontWeight:700,color:'#111827',lineHeight:1}}>{s.num}</div>
              <div style={{width:36,height:4,background:s.color,borderRadius:2,marginTop:12,opacity:0.4}}/>
            </div>
          ))}
        </div>

        {/* Filter */}
        <div style={{display:'flex',gap:8,marginBottom:16,alignItems:'center'}}>
          <button onClick={()=>setFilter('all')} style={filterBtnStyle(filter==='all')}>ทั้งหมด</button>
          <button onClick={()=>setFilter('pending')} style={filterBtnStyle(filter==='pending')}>{`รออนุมัติ${pendingCount>0?` (${pendingCount})`:''}`}</button>
          <button onClick={()=>setFilter('active')} style={filterBtnStyle(filter==='active')}>ใช้งานอยู่</button>
          <button onClick={()=>setFilter('expired')} style={filterBtnStyle(filter==='expired')}>หมดอายุ</button>
          <button onClick={()=>setAddModal(true)} style={{marginLeft:'auto',padding:'7px 16px',borderRadius:8,border:'1px solid #4f46e5',background:'#4f46e5',color:'#fff',cursor:'pointer',fontSize:13,fontWeight:600}}>+ เพิ่มเครื่อง</button>
          <button onClick={fetchLicenses} style={{padding:'7px 16px',borderRadius:8,border:'1px solid #e5e7eb',background:'#fff',color:'#6b7280',cursor:'pointer',fontSize:13}}>↻ รีเฟรช</button>
        </div>

        {/* Table */}
        <div style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:12,overflow:'hidden',boxShadow:'0 1px 3px rgba(0,0,0,0.06)'}}>
          {loading ? <div style={{padding:48,textAlign:'center',color:'#9ca3af'}}>กำลังโหลด...</div> : (
            <table style={{width:'100%',borderCollapse:'collapse'}}>
              <thead style={{background:'#f9fafb'}}>
                <tr>{['ชื่อลูกค้า / PC','Machine ID','แผน','วันหมดอายุ','สถานะ','จัดการ'].map(h=>(
                  <th key={h} style={{textAlign:'left',padding:'11px 16px',fontSize:11,fontWeight:600,color:'#6b7280',textTransform:'uppercase',letterSpacing:'0.06em',borderBottom:'1px solid #e5e7eb'}}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {filtered.length===0
                  ? <tr><td colSpan={6} style={{padding:40,textAlign:'center',color:'#9ca3af'}}>ไม่มีข้อมูล</td></tr>
                  : filtered.map((lic,idx)=>{
                    const st=statusBadge(lic)
                    return (
                      <tr key={lic.id} style={{background:idx%2===0?'#fff':'#fafafa',borderBottom:'1px solid #f3f4f6'}}>
                        <td style={{padding:'13px 16px'}}>
                          <div style={{fontWeight:600,color:'#111827'}}>{lic.customer_name||'-'}</div>
                          <div style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:11,color:'#9ca3af',marginTop:2}}>{lic.pc_name}</div>
                        </td>
                        <td style={{padding:'13px 16px'}}><span style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:11,color:'#9ca3af'}}>{lic.machine_id?.substring(0,16)}...</span></td>
                        <td style={{padding:'13px 16px'}}><span style={{fontSize:13,color:'#4f46e5',fontWeight:500}}>{lic.plan}</span></td>
                        <td style={{padding:'13px 16px'}}><span style={{fontSize:13,color:'#374151'}}>{lic.expire_date||'—'}</span></td>
                        <td style={{padding:'13px 16px'}}><span style={{display:'inline-block',padding:'3px 10px',borderRadius:20,fontSize:11,fontWeight:600,color:st.color,background:st.bg,border:`1px solid ${st.border}`}}>{st.label}</span></td>
                        <td style={{padding:'13px 16px'}}>
                          <div style={{display:'flex',gap:6}}>
                            <button onClick={()=>openModal(lic)} style={{padding:'5px 12px',borderRadius:6,border:'1px solid #c7d2fe',background:'#eef2ff',color:'#4f46e5',cursor:'pointer',fontSize:12,fontWeight:500}}>{!lic.is_active||lic.plan==='pending'?'✓ Approve':'✏️ แก้ไข'}</button>
                            <button onClick={()=>toggleActive(lic)} style={{padding:'5px 12px',borderRadius:6,border:`1px solid ${lic.is_active?'#fca5a5':'#6ee7b7'}`,background:lic.is_active?'#fee2e2':'#d1fae5',color:lic.is_active?'#dc2626':'#059669',cursor:'pointer',fontSize:12,fontWeight:500}}>{lic.is_active?'ปิด':'เปิด'}</button>
                            <button onClick={()=>deleteLicense(lic)} style={{padding:'5px 12px',borderRadius:6,border:'1px solid #e5e7eb',background:'#f9fafb',color:'#9ca3af',cursor:'pointer',fontSize:12,fontWeight:500}}>ลบ</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Edit / Approve Modal */}
      {modal && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.25)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:100}} onClick={()=>setModal(null)}>
          <div style={{background:'#fff',borderRadius:16,padding:32,width:480,maxWidth:'90vw',boxShadow:'0 20px 60px rgba(0,0,0,0.12)'}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:18,fontWeight:700,marginBottom:24,color:'#111827'}}>{!modal.is_active||modal.plan==='pending'?'✅ อนุมัติการใช้งาน':'✏️ แก้ไข License'}</div>
            <div style={{background:'#f9fafb',border:'1px solid #e5e7eb',borderRadius:8,padding:'12px 14px',marginBottom:20}}>
              <div style={{fontSize:11,color:'#9ca3af',marginBottom:4}}>Machine ID</div>
              <div style={{fontFamily:"'IBM Plex Mono',monospace",color:'#4f46e5',fontSize:11,wordBreak:'break-all'}}>{modal.machine_id}</div>
              <div style={{fontSize:11,color:'#9ca3af',marginTop:8,marginBottom:4}}>PC Name</div>
              <div style={{fontSize:13,color:'#374151'}}>{modal.pc_name}</div>
            </div>
            <div style={{marginBottom:16}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>ชื่อลูกค้า / บริษัท</label>
              <input style={inp} value={editName} onChange={e=>setEditName(e.target.value)} placeholder="เช่น บริษัท ABC จำกัด" />
            </div>
            <div style={{marginBottom:16}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>แผนการใช้งาน</label>
              <select style={{...inp,cursor:'pointer'}} value={editPlan} onChange={e=>setEditPlan(e.target.value)}>
                <option value="standard">Standard</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div style={{marginBottom:8}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>วันหมดอายุ</label>
              <input style={inp} type="date" value={editExpire} onChange={e=>setEditExpire(e.target.value)} />
              {editExpire&&<div style={{fontSize:11,color:'#6b7280',marginTop:6}}>พ.ศ.: {dateToBEString(editExpire)}</div>}
            </div>
            <div style={{display:'flex',gap:10,marginTop:24,justifyContent:'flex-end'}}>
              <button onClick={()=>setModal(null)} style={{padding:'10px 22px',borderRadius:8,border:'1px solid #e5e7eb',background:'#fff',color:'#6b7280',cursor:'pointer',fontSize:14,fontWeight:600}}>ยกเลิก</button>
              <button onClick={saveApprove} disabled={saving} style={{padding:'10px 22px',borderRadius:8,border:'none',background:'#4f46e5',color:'#fff',cursor:'pointer',fontSize:14,fontWeight:600}}>{saving?'กำลังบันทึก...':'บันทึก & อนุมัติ'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Machine Modal */}
      {addModal && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.25)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:100}} onClick={closeAddModal}>
          <div style={{background:'#fff',borderRadius:16,padding:32,width:480,maxWidth:'90vw',boxShadow:'0 20px 60px rgba(0,0,0,0.12)'}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:18,fontWeight:700,marginBottom:8,color:'#111827'}}>➕ เพิ่มเครื่องใหม่</div>
            <div style={{fontSize:13,color:'#6b7280',marginBottom:24}}>ลงทะเบียน License สำหรับเครื่องลูกค้าใหม่</div>

            <div style={{marginBottom:16}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>ชื่อลูกค้า / บริษัท <span style={{color:'#dc2626'}}>*</span></label>
              <input style={inp} value={addName} onChange={e=>setAddName(e.target.value)} placeholder="เช่น บริษัท ABC จำกัด" disabled={addSaving} />
            </div>

            <div style={{marginBottom:16}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>Machine ID <span style={{color:'#dc2626'}}>*</span></label>
              <input style={{...inp,fontFamily:"'IBM Plex Mono',monospace",fontSize:12}} value={addMachineId} onChange={e=>setAddMachineId(e.target.value)} placeholder="เช่น 99d1cb80a84f1b7fed3a72a471642e40" disabled={addSaving} />
              <div style={{fontSize:11,color:'#6b7280',marginTop:6}}>ดู Machine ID ได้จากหน้า popup ของ agent บนเครื่องลูกค้า</div>
            </div>

            <div style={{marginBottom:16}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>PC Name <span style={{color:'#9ca3af',fontWeight:400}}>(ไม่บังคับ)</span></label>
              <input style={inp} value={addPcName} onChange={e=>setAddPcName(e.target.value)} placeholder="เช่น DESKTOP-ABC123" disabled={addSaving} />
            </div>

            <div style={{marginBottom:16}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>แผนการใช้งาน</label>
              <select style={{...inp,cursor:'pointer'}} value={addPlan} onChange={e=>setAddPlan(e.target.value)} disabled={addSaving}>
                <option value="standard">Standard</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>

            <div style={{marginBottom:8}}>
              <label style={{display:'block',fontSize:12,color:'#374151',marginBottom:6,fontWeight:500}}>วันหมดอายุ <span style={{color:'#9ca3af',fontWeight:400}}>(ว่าง = ไม่มีวันหมดอายุ)</span></label>
              <input style={inp} type="date" value={addExpire} onChange={e=>setAddExpire(e.target.value)} disabled={addSaving} />
              {addExpire && <div style={{fontSize:11,color:'#6b7280',marginTop:6}}>พ.ศ.: {dateToBEString(addExpire)}</div>}
            </div>

            <div style={{display:'flex',gap:10,marginTop:24,justifyContent:'flex-end'}}>
              <button onClick={closeAddModal} disabled={addSaving} style={{padding:'10px 22px',borderRadius:8,border:'1px solid #e5e7eb',background:'#fff',color:'#6b7280',cursor:'pointer',fontSize:14,fontWeight:600}}>ยกเลิก</button>
              <button onClick={saveNewLicense} disabled={addSaving} style={{padding:'10px 22px',borderRadius:8,border:'none',background:'#4f46e5',color:'#fff',cursor:addSaving?'not-allowed':'pointer',fontSize:14,fontWeight:600,opacity:addSaving?0.6:1}}>{addSaving?'กำลังบันทึก...':'บันทึก'}</button>
            </div>
          </div>
        </div>
      )}

      {toast&&<div style={{position:'fixed',bottom:28,right:28,background:'#111827',borderRadius:10,padding:'12px 20px',fontSize:14,color:'#fff',zIndex:200,boxShadow:'0 4px 20px rgba(0,0,0,0.15)'}}>{toast}</div>}
    </div>
  )
}
