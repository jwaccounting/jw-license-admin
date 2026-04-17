'use client'
import { useState, useEffect, useCallback } from 'react'

const SUPABASE_URL      = 'https://hklwbvpasiukjxvrrkxb.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrbHdidnBhc2l1a2p4dnJya3hiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4MDQyOTcsImV4cCI6MjA5MDM4MDI5N30.EQGlDfMs6HH3PwQ__Oo-Kc8Lzf47gSABUe90ttQWSGg'

const headers = {
  'apikey': SUPABASE_ANON_KEY,
  'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
}

type License = {
  id: number
  machine_id: string
  customer_name: string
  plan: string
  is_active: boolean
  expire_date: string | null
  pc_name: string
  os_version: string
  created_at: string
}

// แปลง CE → BE
function toBE(ceDate: string): string {
  if (!ceDate) return ''
  const d = new Date(ceDate)
  const day   = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year  = d.getFullYear() + 543
  return `${day}/${month}/${year}`
}

// แปลง input date (YYYY-MM-DD) → BE string สำหรับ Supabase
function dateToBEString(dateInput: string): string {
  if (!dateInput) return ''
  const [y, m, d] = dateInput.split('-')
  return `${d}/${m}/${parseInt(y) + 543}`
}

// แปลง BE → YYYY-MM-DD สำหรับ date input
function beToInputDate(be: string): string {
  if (!be) return ''
  try {
    const [d, m, y] = be.split('/')
    return `${parseInt(y) - 543}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`
  } catch { return '' }
}

function statusBadge(lic: License) {
  if (!lic.is_active || lic.plan === 'pending') return { label: 'รอ Approve', color: '#f59e0b', bg: '#f59e0b18' }
  if (!lic.expire_date) return { label: 'Active ∞', color: '#10b981', bg: '#10b98118' }
  const exp = new Date(lic.expire_date.includes('/') ? beToInputDate(lic.expire_date) : lic.expire_date)
  const today = new Date()
  const daysLeft = Math.floor((exp.getTime() - today.getTime()) / 86400000)
  if (daysLeft < 0)  return { label: 'หมดอายุ', color: '#ef4444', bg: '#ef444418' }
  if (daysLeft < 30) return { label: `เหลือ ${daysLeft} วัน`, color: '#f59e0b', bg: '#f59e0b18' }
  return { label: `เหลือ ${daysLeft} วัน`, color: '#10b981', bg: '#10b98118' }
}

export default function AdminPage() {
  const [licenses, setLicenses] = useState<License[]>([])
  const [loading, setLoading]   = useState(true)
  const [filter, setFilter]     = useState<'all'|'pending'|'active'|'expired'>('all')
  const [modal, setModal]       = useState<License | null>(null)
  const [editName, setEditName] = useState('')
  const [editPlan, setEditPlan] = useState('')
  const [editExpire, setEditExpire] = useState('')
  const [saving, setSaving]     = useState(false)
  const [toast, setToast]       = useState('')

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const fetchLicenses = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/licenses?select=*&order=created_at.desc`,
        { headers }
      )
      const data = await res.json()
      setLicenses(Array.isArray(data) ? data : [])
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
  }, [])

  useEffect(() => { fetchLicenses() }, [fetchLicenses])

  const openModal = (lic: License) => {
    setModal(lic)
    setEditName(lic.customer_name || '')
    setEditPlan(lic.plan || 'standard')
    setEditExpire(beToInputDate(lic.expire_date || ''))
  }

  const saveApprove = async () => {
    if (!modal) return
    setSaving(true)
    const expireBE = editExpire ? dateToBEString(editExpire) : null
    await fetch(`${SUPABASE_URL}/rest/v1/licenses?id=eq.${modal.id}`, {
      method: 'PATCH',
      headers: { ...headers, 'Prefer': 'return=minimal' },
      body: JSON.stringify({
        customer_name: editName,
        plan:          editPlan,
        is_active:     true,
        expire_date:   expireBE,
      })
    })
    setSaving(false)
    setModal(null)
    showToast('✅ อนุมัติสำเร็จ')
    fetchLicenses()
  }

  const toggleActive = async (lic: License) => {
    await fetch(`${SUPABASE_URL}/rest/v1/licenses?id=eq.${lic.id}`, {
      method: 'PATCH',
      headers: { ...headers, 'Prefer': 'return=minimal' },
      body: JSON.stringify({ is_active: !lic.is_active })
    })
    showToast(lic.is_active ? '🔴 ปิดการใช้งานแล้ว' : '🟢 เปิดการใช้งานแล้ว')
    fetchLicenses()
  }

  const deleteLicense = async (lic: License) => {
    if (!confirm(`ลบ ${lic.customer_name} ออกจากระบบ?`)) return
    await fetch(`${SUPABASE_URL}/rest/v1/licenses?id=eq.${lic.id}`, {
      method: 'DELETE', headers
    })
    showToast('🗑️ ลบแล้ว')
    fetchLicenses()
  }

  const filtered = licenses.filter(l => {
    if (filter === 'pending') return !l.is_active || l.plan === 'pending'
    if (filter === 'active')  return l.is_active && l.plan !== 'pending'
    if (filter === 'expired') {
      if (!l.expire_date) return false
      const exp = new Date(l.expire_date.includes('/') ? beToInputDate(l.expire_date) : l.expire_date)
      return exp < new Date()
    }
    return true
  })

  const pendingCount = licenses.filter(l => !l.is_active || l.plan === 'pending').length

  const s: Record<string, React.CSSProperties> = {
    page: { minHeight: '100vh', background: '#0a0a0f', color: '#e8e8f0', padding: '0' },
    header: { background: 'linear-gradient(135deg, #0d0d1a 0%, #111128 100%)', borderBottom: '1px solid #1e1e3a', padding: '20px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
    logo: { display: 'flex', alignItems: 'center', gap: '12px' },
    logoIcon: { width: 40, height: 40, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 700, color: '#fff' },
    logoText: { fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: '-0.5px' },
    logoSub: { fontSize: 12, color: '#6b7280', marginTop: 1 },
    body: { padding: '28px 32px' },
    statsRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 },
    statCard: { background: '#111128', border: '1px solid #1e1e3a', borderRadius: 12, padding: '20px 24px' },
    statNum: { fontSize: 32, fontWeight: 700, lineHeight: 1 },
    statLabel: { fontSize: 13, color: '#6b7280', marginTop: 6 },
    filterRow: { display: 'flex', gap: 8, marginBottom: 20, alignItems: 'center' },
    filterBtn: (active: boolean) => ({ padding: '7px 18px', borderRadius: 8, border: `1px solid ${active ? '#6366f1' : '#1e1e3a'}`, background: active ? '#6366f118' : 'transparent', color: active ? '#818cf8' : '#6b7280', cursor: 'pointer', fontSize: 13, fontWeight: active ? 600 : 400, transition: 'all .15s' }),
    refreshBtn: { marginLeft: 'auto', padding: '7px 16px', borderRadius: 8, border: '1px solid #1e1e3a', background: 'transparent', color: '#6b7280', cursor: 'pointer', fontSize: 13 },
    table: { width: '100%', borderCollapse: 'collapse' as const },
    th: { textAlign: 'left' as const, padding: '10px 16px', fontSize: 11, fontWeight: 600, color: '#4b5563', textTransform: 'uppercase' as const, letterSpacing: '0.08em', borderBottom: '1px solid #1e1e3a' },
    td: { padding: '14px 16px', borderBottom: '1px solid #0f0f20', fontSize: 13 },
    badge: (color: string, bg: string) => ({ display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, color, background: bg, border: `1px solid ${color}30` }),
    actionBtn: (color: string) => ({ padding: '5px 12px', borderRadius: 6, border: `1px solid ${color}40`, background: `${color}10`, color, cursor: 'pointer', fontSize: 12, fontWeight: 500 }),
    mono: { fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, color: '#4b5563' },
    overlay: { position: 'fixed' as const, inset: 0, background: '#00000080', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
    modalBox: { background: '#111128', border: '1px solid #1e1e3a', borderRadius: 16, padding: 32, width: 480, maxWidth: '90vw' },
    modalTitle: { fontSize: 18, fontWeight: 700, marginBottom: 24, color: '#fff' },
    label: { display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 6, fontWeight: 500 },
    input: { width: '100%', padding: '10px 14px', background: '#0a0a0f', border: '1px solid #1e1e3a', borderRadius: 8, color: '#e8e8f0', fontSize: 14, boxSizing: 'border-box' as const, outline: 'none' },
    btnRow: { display: 'flex', gap: 10, marginTop: 24, justifyContent: 'flex-end' },
    btn: (color: string) => ({ padding: '10px 22px', borderRadius: 8, border: 'none', background: color, color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 600 }),
    toast: { position: 'fixed' as const, bottom: 28, right: 28, background: '#1e1e3a', border: '1px solid #2e2e5a', borderRadius: 10, padding: '12px 20px', fontSize: 14, color: '#e8e8f0', zIndex: 200 },
  }

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.logo}>
          <div style={s.logoIcon}>JW</div>
          <div>
            <div style={s.logoText}>JW RPA — License Admin</div>
            <div style={s.logoSub}>ระบบจัดการสิทธิ์การใช้งาน</div>
          </div>
        </div>
        <div style={{ fontSize: 13, color: '#4b5563' }}>
          {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>

      <div style={s.body}>
        {/* Stats */}
        <div style={s.statsRow}>
          {[
            { num: licenses.length, label: 'เครื่องทั้งหมด', color: '#818cf8' },
            { num: licenses.filter(l => l.is_active && l.plan !== 'pending').length, label: 'ใช้งานอยู่', color: '#10b981' },
            { num: pendingCount, label: 'รออนุมัติ', color: '#f59e0b' },
            { num: licenses.filter(l => { if (!l.expire_date) return false; const exp = new Date(l.expire_date.includes('/') ? beToInputDate(l.expire_date) : l.expire_date); return exp < new Date() }).length, label: 'หมดอายุ', color: '#ef4444' },
          ].map((s2, i) => (
            <div key={i} style={s.statCard}>
              <div style={{ ...s.statNum, color: s2.color }}>{s2.num}</div>
              <div style={s.statLabel}>{s2.label}</div>
            </div>
          ))}
        </div>

        {/* Filter */}
        <div style={s.filterRow}>
          {(['all','pending','active','expired'] as const).map(f => (
            <button key={f} style={s.filterBtn(filter === f)} onClick={() => setFilter(f)}>
              {f === 'all' ? 'ทั้งหมด' : f === 'pending' ? `รออนุมัติ ${pendingCount > 0 ? `(${pendingCount})` : ''}` : f === 'active' ? 'ใช้งานอยู่' : 'หมดอายุ'}
            </button>
          ))}
          <button style={s.refreshBtn} onClick={fetchLicenses}>↻ รีเฟรช</button>
        </div>

        {/* Table */}
        <div style={{ background: '#111128', border: '1px solid #1e1e3a', borderRadius: 12, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#4b5563' }}>กำลังโหลด...</div>
          ) : (
            <table style={s.table}>
              <thead>
                <tr>
                  {['ชื่อลูกค้า / PC', 'Machine ID', 'แผน', 'วันหมดอายุ', 'สถานะ', 'จัดการ'].map(h => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} style={{ ...s.td, textAlign: 'center', color: '#4b5563', padding: 40 }}>ไม่มีข้อมูล</td></tr>
                ) : filtered.map(lic => {
                  const st = statusBadge(lic)
                  return (
                    <tr key={lic.id} style={{ transition: 'background .1s' }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#0d0d1e')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                      <td style={s.td}>
                        <div style={{ fontWeight: 600, color: '#e8e8f0' }}>{lic.customer_name || '-'}</div>
                        <div style={{ ...s.mono, marginTop: 3 }}>{lic.pc_name}</div>
                      </td>
                      <td style={s.td}>
                        <span style={s.mono}>{lic.machine_id?.substring(0, 16)}...</span>
                      </td>
                      <td style={s.td}>
                        <span style={{ fontSize: 13, color: '#818cf8', fontWeight: 500 }}>{lic.plan}</span>
                      </td>
                      <td style={s.td}>
                        <span style={{ fontSize: 13 }}>{lic.expire_date || '—'}</span>
                      </td>
                      <td style={s.td}>
                        <span style={s.badge(st.color, st.bg)}>{st.label}</span>
                      </td>
                      <td style={{ ...s.td, display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button style={s.actionBtn('#6366f1')} onClick={() => openModal(lic)}>
                          {!lic.is_active || lic.plan === 'pending' ? '✓ Approve' : '✏️ แก้ไข'}
                        </button>
                        <button style={s.actionBtn(lic.is_active ? '#ef4444' : '#10b981')} onClick={() => toggleActive(lic)}>
                          {lic.is_active ? 'ปิด' : 'เปิด'}
                        </button>
                        <button style={s.actionBtn('#4b5563')} onClick={() => deleteLicense(lic)}>ลบ</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div style={s.overlay} onClick={() => setModal(null)}>
          <div style={s.modalBox} onClick={e => e.stopPropagation()}>
            <div style={s.modalTitle}>
              {!modal.is_active || modal.plan === 'pending' ? '✅ อนุมัติการใช้งาน' : '✏️ แก้ไข License'}
            </div>

            <div style={{ background: '#0a0a0f', borderRadius: 8, padding: '12px 14px', marginBottom: 20, fontSize: 12 }}>
              <div style={{ color: '#4b5563', marginBottom: 4 }}>Machine ID</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#818cf8', fontSize: 11, wordBreak: 'break-all' }}>{modal.machine_id}</div>
              <div style={{ color: '#4b5563', marginTop: 8, marginBottom: 4 }}>PC Name</div>
              <div style={{ color: '#9ca3af' }}>{modal.pc_name}</div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={s.label}>ชื่อลูกค้า / บริษัท</label>
              <input style={s.input} value={editName} onChange={e => setEditName(e.target.value)} placeholder="เช่น บริษัท ABC จำกัด" />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={s.label}>แผนการใช้งาน</label>
              <select style={{ ...s.input, cursor: 'pointer' }} value={editPlan} onChange={e => setEditPlan(e.target.value)}>
                <option value="standard">Standard</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>

            <div style={{ marginBottom: 8 }}>
              <label style={s.label}>วันหมดอายุ (ปี ค.ศ.)</label>
              <input style={s.input} type="date" value={editExpire} onChange={e => setEditExpire(e.target.value)} />
              {editExpire && <div style={{ fontSize: 11, color: '#6b7280', marginTop: 6 }}>พ.ศ.: {dateToBEString(editExpire)}</div>}
            </div>

            <div style={s.btnRow}>
              <button style={{ ...s.btn('#1e1e3a'), color: '#6b7280' }} onClick={() => setModal(null)}>ยกเลิก</button>
              <button style={s.btn('#6366f1')} onClick={saveApprove} disabled={saving}>
                {saving ? 'กำลังบันทึก...' : 'บันทึก & อนุมัติ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && <div style={s.toast}>{toast}</div>}
    </div>
  )
}
