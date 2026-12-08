'use client'

import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Box,
  ClipboardList,
  Pencil,
  Settings,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'

const initialProducts = [
  { code: '001', name: 'Comfort', color: 'Qizil', material: 'Charm', price: '360 000', pairs: 7, boxes: 0, sizes: { 33: 0, 34: 1, 35: 2, 36: 0, 37: 0, 38: 3, 39: 0, 40: 1, 41: 0, 42: 0 }, tone: 'sand' },
  { code: '002', name: 'Comfort', color: 'Qora', material: 'Charm', price: '360 000', pairs: 5, boxes: 2, sizes: { 33: 0, 34: 0, 35: 0, 36: 1, 37: 0, 38: 2, 39: 0, 40: 2, 41: 0, 42: 0 }, tone: 'ink' },
  { code: '003', name: 'Classic', color: 'Jigarrang', material: 'Charm', price: '420 000', pairs: 12, boxes: 1, sizes: { 33: 1, 34: 1, 35: 2, 36: 2, 37: 2, 38: 2, 39: 1, 40: 1, 41: 0, 42: 0 }, tone: 'clay' },
]

const entries = [
  { id: 40, amount: '1 Juft', date: '22 okt. 2026 · 18:07', isoDate: '2026-10-22', productCode: '001' },
  { id: 39, amount: '1 Juft', date: '22 okt. 2026 · 18:07', isoDate: '2026-10-22', productCode: '002' },
  { id: 38, amount: '2 Juft', date: '22 okt. 2026 · 18:07', isoDate: '2026-10-22', productCode: '003' },
]

function ProductImage({ tone }: { tone: string }) {
  return <div className={`product-image ${tone}`} aria-hidden="true"><span /></div>
}

export default function Page() {
  const [tab, setTab] = useState('Ombor')
  const [products, setProducts] = useState(initialProducts)
  const [query, setQuery] = useState('')
  const [season, setSeason] = useState('Barcha fasllar')
  const [selectedDate, setSelectedDate] = useState('2026-10-22')
  const [language, setLanguage] = useState('uz')
  const [notice, setNotice] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<(typeof initialProducts)[number] | null>(null)
  const [form, setForm] = useState({ code: '', name: '', type: 'Basanochka', color: '', material: '', price: '', costPrice: '', season: 'Bahor' })
  const [quantityMode, setQuantityMode] = useState<'pairs' | 'boxes'>('pairs')
  const [sizes, setSizes] = useState<Record<number, number>>(() => Object.fromEntries(Array.from({ length: 10 }, (_, index) => [index + 33, 0])))
  const [boxQuantity, setBoxQuantity] = useState(0)
  const filtered = useMemo(() => products.filter((product) => `${product.code} ${product.name} ${product.color}`.toLowerCase().includes(query.toLowerCase())), [products, query])
  const selectedEntries = useMemo(() => entries.filter((entry) => entry.isoDate === selectedDate), [selectedDate])
  const soldCount = selectedEntries.reduce((sum, entry) => sum + Number.parseInt(entry.amount, 10), 0)
  const formattedDate = new Intl.DateTimeFormat('uz-UZ', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${selectedDate}T12:00:00`))

  const tabs = [
    { label: 'Ombor', icon: Box },
    { label: 'Sotuvlar', icon: ClipboardList },
    { label: 'Sozlamalar', icon: Settings },
  ]

  function notify(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2400)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">QUEEN&apos;SWALK · INVENTORY</p>
          <h1>{tab === 'Tafsilotlar' ? 'Mahsulot tafsilotlari' : tab}</h1>
          <p className="subtitle">{tab === 'Ombor' ? 'Mahsulotlar va qoldiqlarni boshqaring' : tab === 'Sotuvlar' ? 'Kunlik savdo ko&apos;rsatkichlari' : tab === 'Mahsulot qo\u2019shish' ? "Yangi mahsulot ma'lumotlarini kiriting" : tab === 'Tafsilotlar' ? "Mahsulot ma'lumotlari va qoldiqlar" : "Hisob va do'kon sozlamalari"}</p>
        </div>
        <div className="top-actions">
          {tab === 'Ombor' && <button className="add-button" onClick={() => setTab('Mahsulot qo\u2019shish')} aria-label="Mahsulot qo&apos;shish"><Plus size={25} /></button>}
          {tab === 'Tafsilotlar' && <button className="edit-button" onClick={() => notify('Tahrirlash rejimi yoqildi')} aria-label="Mahsulotni tahrirlash"><Pencil size={20} /></button>}
          <button className="avatar-button" onClick={() => setTab('Sozlamalar')} aria-label="Profilni ochish">SS</button>
        </div>
      </header>

      <section className="content">
        {tab === 'Ombor' && <>
          <div className="search-row">
            <div className="search-box"><Search size={21} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Artikul yoki mahsulot nomi..." aria-label="Mahsulot qidirish" /></div>
          </div>
          <label className="season-select">Mavsum<select value={season} onChange={(event) => setSeason(event.target.value)}><option>Barcha fasllar</option><option>Bahor</option><option>Yoz</option><option>Kuz</option><option>Qish</option></select></label>
          <div className="section-heading"><div><h2>Mahsulotlar</h2><p>{filtered.length} ta variant</p></div><button className="text-button" onClick={() => notify('Barcha mahsulotlar ko&apos;rsatildi')}>Barchasi <ChevronRight size={17} /></button></div>
          <div className="product-list">
            {filtered.map((product) => <button className="product-card" key={product.code} onClick={() => { setSelectedProduct(product); setTab('Tafsilotlar') }}>
              <ProductImage tone={product.tone} />
              <div className="product-info"><div className="product-title"><span className="code">{product.code}</span><h3>{product.name}</h3></div><p>{product.color} <i>•</i> {product.material}</p><div className="product-bottom"><strong>{product.price} <small>so&apos;m</small></strong><span>{product.pairs} Juft <i>•</i> {product.boxes} Quti</span></div></div><ChevronRight className="card-arrow" size={20} />
            </button>)}
          </div>
        </>}

        {tab === 'Tafsilotlar' && selectedProduct && <section className="details-page">
          <button className="back-link" onClick={() => setTab('Ombor')}><ArrowLeft size={18} /> Omborga qaytish</button>
          <div className="details-hero"><ProductImage tone={selectedProduct.tone} /><div><span className="detail-code">#{selectedProduct.code}</span><h2>{selectedProduct.name}</h2><p>{selectedProduct.color} <i>•</i> {selectedProduct.material} <i>•</i> {'type' in selectedProduct ? selectedProduct.type : 'Basanochka'}</p><p className="detail-season">Bahor · Yoz · Kuz</p></div></div>
          <div className="detail-price"><div><span>Sotuv narxi</span><strong>{selectedProduct.price} <small>so&apos;m</small></strong></div><div className="cost-price"><span>Kelish narxi</span><strong>{'costPrice' in selectedProduct ? selectedProduct.costPrice : '200 000'} <small>so&apos;m</small></strong></div></div>
          <div className="detail-grid"><div><span>Mahsulot turi</span><strong>{'type' in selectedProduct ? selectedProduct.type : 'Basanochka'}</strong></div><div><span>Mavsum</span><strong>{'season' in selectedProduct ? selectedProduct.season : 'Bahor'}</strong></div><div><span>Qutilar</span><strong>{selectedProduct.boxes}</strong></div></div><section className="detail-sizes"><h3>Mavjud o&apos;lchamlar</h3><div className="detail-size-list">{Object.entries(selectedProduct.sizes ?? {}).filter(([, quantity]) => quantity > 0).map(([size, quantity]) => <span key={size}>{size}: <strong>{quantity}</strong></span>)}</div></section>
        </section>}

        {tab === 'Mahsulot qo\u2019shish' && <section className="add-product-card">
          <div className="form-heading"><button className="back-link" onClick={() => setTab('Ombor')}><ArrowLeft size={18} /> Omborga qaytish</button><h2>Yangi mahsulot</h2><p>Mahsulot ma&apos;lumotlarini kiriting</p></div>
          <form onSubmit={(event) => { event.preventDefault(); if (!form.code || !form.name || !form.price || !form.costPrice) return notify('Barcha narx maydonlarini kiriting'); const totalPairs = Object.values(sizes).reduce((sum, value) => sum + value, 0); setProducts((current) => [...current, { ...form, pairs: quantityMode === 'pairs' ? totalPairs : 0, boxes: quantityMode === 'boxes' ? boxQuantity : 0, sizes, tone: 'sand' }]); setForm({ code: '', name: '', type: 'Basanochka', color: '', material: '', price: '', costPrice: '', season: 'Bahor' }); setSizes(Object.fromEntries(Array.from({ length: 10 }, (_, index) => [index + 33, 0]))); setBoxQuantity(0); setQuantityMode('pairs'); setTab('Ombor'); notify('Mahsulot qo\u2019shildi') }}>
            <div className="form-grid"><label>Artikul<input required value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="004" /></label><label>Mahsulot nomi<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Comfort" /></label><label>Mahsulot turi<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{['Basanochka', 'Tapochka', 'Makasima', 'Skechers', 'Etik', 'Krasovka', 'Baletka'].map((type) => <option key={type}>{type}</option>)}</select></label><label>Mavsum<select value={form.season} onChange={(event) => setForm({ ...form, season: event.target.value })}>{['Bahor', 'Yoz', 'Kuz', 'Qish'].map((item) => <option key={item}>{item}</option>)}</select></label><label>Rang<input value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} placeholder="Qora" /></label><label>Material<input value={form.material} onChange={(event) => setForm({ ...form, material: event.target.value })} placeholder="Charm" /></label><label>Sotuv narxi <span>(so&apos;m)</span><input required inputMode="numeric" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="360 000" /></label><label>Kelish narxi <span>(so&apos;m)</span><input required inputMode="numeric" value={form.costPrice} onChange={(event) => setForm({ ...form, costPrice: event.target.value })} placeholder="280 000" /></label></div>
            <div className="quantity-tabs" role="tablist"><button type="button" className={quantityMode === 'pairs' ? 'active' : ''} onClick={() => setQuantityMode('pairs')}>Juftlar</button><button type="button" className={quantityMode === 'boxes' ? 'active' : ''} onClick={() => setQuantityMode('boxes')}>Qutilar</button></div>
            {quantityMode === 'pairs' ? <><div className="sizes-heading"><h3>O&apos;lchamlar bo&apos;yicha qoldiq</h3><p>Har bir o&apos;lcham uchun juft sonini kiriting</p></div><div className="size-grid">{Object.keys(sizes).map((size) => { const number = Number(size); return <div className="size-card" key={number}><strong>{number}</strong><div className="size-controls"><button type="button" onClick={() => setSizes((current) => ({ ...current, [number]: Math.max(0, current[number] - 1) }))} aria-label={`${number} o'lchamni kamaytirish`}>−</button><input aria-label={`${number} o'lcham miqdori`} value={sizes[number]} onChange={(event) => setSizes((current) => ({ ...current, [number]: Math.max(0, Number(event.target.value) || 0) }))} /><button type="button" onClick={() => setSizes((current) => ({ ...current, [number]: current[number] + 1 }))} aria-label={`${number} o'lchamni oshirish`}>+</button></div></div>})}</div></> : <><div className="box-quantity"><p>Qutilar soni</p><div className="box-counter"><button type="button" onClick={() => setBoxQuantity((value) => Math.max(0, value - 1))}>−</button><input type="number" min="0" value={boxQuantity} onChange={(event) => setBoxQuantity(Math.max(0, Number(event.target.value) || 0))} aria-label="Qutilar soni" /><button type="button" onClick={() => setBoxQuantity((value) => value + 1)}>+</button></div></div><div className="sizes-heading"><h3>Quti o&apos;lchamlari</h3><p>Har bir qutidagi o&apos;lchamlar miqdorini kiriting</p></div><div className="size-grid">{Object.keys(sizes).map((size) => { const number = Number(size); return <div className="size-card" key={number}><strong>{number}</strong><div className="size-controls"><button type="button" onClick={() => setSizes((current) => ({ ...current, [number]: Math.max(0, current[number] - 1) }))} aria-label={`${number} o'lchamni kamaytirish`}>−</button><input aria-label={`${number} o'lcham miqdori`} value={sizes[number]} onChange={(event) => setSizes((current) => ({ ...current, [number]: Math.max(0, Number(event.target.value) || 0) }))} /><button type="button" onClick={() => setSizes((current) => ({ ...current, [number]: current[number] + 1 }))} aria-label={`${number} o'lchamni oshirish`}>+</button></div></div>})}</div></>}<button className="save-button" type="submit">Mahsulotni saqlash</button>
          </form>
        </section>}

        {tab === 'Sotuvlar' && <>
          <div className="date-card"><button onClick={() => { const date = new Date(`${selectedDate}T12:00:00`); date.setDate(date.getDate() - 1); setSelectedDate(date.toISOString().slice(0, 10)) }} aria-label="Oldingi kun"><ArrowLeft size={22} /></button><label>Sanani tanlang<input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} aria-label="Sotuv sanasini tanlang" /><strong>{formattedDate}</strong></label><button onClick={() => { const date = new Date(`${selectedDate}T12:00:00`); date.setDate(date.getDate() + 1); setSelectedDate(date.toISOString().slice(0, 10)) }} aria-label="Keyingi kun"><ArrowRight size={22} /></button></div>
          <div className="metric-card"><div className="sales-metric-top"><p>{selectedDate} · Tushum</p><span className="sold-count">{soldCount} ta sotildi</span></div><strong>0 <small>so&apos;m</small></strong><span>Foyda: 0 so&apos;m</span></div>
          <div className="section-heading sales-heading"><div><h2>So&apos;nggi sotuvlar</h2><p>Bugungi faoliyat</p></div></div>
          <div className="sales-list">{selectedEntries.length ? selectedEntries.map((entry) => { const product = products.find((item) => item.code === entry.productCode) ?? products[0]; return <div className="sale-card" key={entry.id}><ProductImage tone={product.tone} /><div className="sale-info"><div className="sale-top"><span>#{entry.id}</span><strong>{entry.amount}</strong></div><h3>{product.name}</h3><p>{product.color} <i>•</i> {product.material} <i>•</i> {product.type ?? 'Basanochka'}</p><div className="sale-price">{product.price} <small>so&apos;m</small></div><span className="sale-date">{entry.date}</span><button className="cancel-sale" onClick={() => notify('Sotuv bekor qilindi')}><Trash2 size={16} /> Bekor qilish</button></div></div>}) : <div className="empty-sales">Bu sana uchun sotuvlar topilmadi</div>}</div>
        </>}

        {tab === 'Sozlamalar' && <>
          <section className="profile-card"><div className="profile-avatar">SS</div><div><h2>Shohrux Shamuratov</h2><p>+998 90 336 40 44</p><span>Boshqaruvchi</span></div><ChevronRight size={20} /></section>
          <section className="settings-card"><div className="settings-title"><h2>Sozlamalar</h2><p>Ilovani o&apos;zingizga moslang</p></div><label className="setting-line">Do&apos;kon nomi<input defaultValue="Queen&apos;sWalk" /></label><div className="setting-line"><span>Til</span><div className="language-toggle"><button className={language === 'uz' ? 'active' : ''} onClick={() => setLanguage('uz')}>UZ</button><button className={language === 'ru' ? 'active' : ''} onClick={() => setLanguage('ru')}>RU</button></div></div><button className="save-button" onClick={() => notify('Sozlamalar saqlandi')}>O&apos;zgarishlarni saqlash</button></section>
          <section className="users-card"><div className="section-heading"><div><h2>Foydalanuvchilar</h2><p>Jamoa a&apos;zolari va ularning rollari</p></div><button className="user-add" onClick={() => notify('Yangi foydalanuvchi qo&apos;shish oynasi ochildi')} aria-label="Foydalanuvchi qo&apos;shish"><Plus size={19} /></button></div><div className="user-list"><div className="user-row"><div className="user-avatar green-avatar">SS</div><div><strong>Shohrux Shamuratov</strong><span>+998 90 336 40 44</span></div><b>Boshqaruvchi</b></div><div className="user-row"><div className="user-avatar blue-avatar">AM</div><div><strong>Aziza Mamatova</strong><span>+998 90 555 12 31</span></div><b>Sotuvchi</b></div><div className="user-row"><div className="user-avatar peach-avatar">BK</div><div><strong>Bekzod Karimov</strong><span>+998 90 777 21 10</span></div><b>Omborchi</b></div></div></section>
        </>}
      </section>

      {notice && <div className="toast" role="status">{notice}</div>}
      <nav className="bottom-nav" aria-label="Asosiy navigatsiya">{tabs.map(({ label, icon: Icon }) => <button key={label} className={tab === label ? 'selected' : ''} onClick={() => setTab(label)}><Icon size={22} /><span>{label}</span></button>)}</nav>
    </main>
  )
}
