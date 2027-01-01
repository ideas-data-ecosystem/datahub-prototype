import { useState, type FormEvent } from 'react'
import { ArrowLeft, ChevronRight, Database, Files, Plus, Search } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { categories, standards, statuses, versionRows, type Dataset, type Metadata } from './datasets'
import { datasetSubmissions, displayDate, submissionFindings, versionNumber, type Finding, type Production } from './production'
import { detailPath, listPath, publicDatasetPath, registerPath, submitPath } from './routes'
import { CsvPreview } from './CsvPreview'

export function Feedback({ title, children }: { title: string; children: React.ReactNode }) {
  return <Card><CardContent className="feedback"><Database aria-hidden="true" /><h2>{title}</h2>{children}</CardContent></Card>
}

export function FindingList({ findings }: { findings: Finding[] }) {
  return <ul className="grid gap-3">
    {findings.map(finding => <li key={finding.id} className="rounded-md border border-border p-3">
      <p className="font-semibold">{finding.title}</p>
      <p className="text-xs text-muted-foreground">Tingkat: {finding.severity}</p>
      <p className="mt-1 whitespace-pre-wrap break-words">{finding.description}</p>
    </li>)}
  </ul>
}

function Status({ value }: { value: string }) {
  return <Badge variant="outline" className={value === 'Tinjauan selesai' ? 'status-green' : value === 'Perlu perbaikan' ? 'status-amber' : 'status-neutral'}>{value}</Badge>
}

export function Filter({ label, all, options, value, set, placeholder }: { label: string; all?: string; options: string[]; value: string; set: (value: string) => void; placeholder?: string }) {
  return <Select value={value} onValueChange={set}>
    <SelectTrigger aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger>
    <SelectContent>
      {all && <SelectItem value="all">{all}</SelectItem>}
      {options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
    </SelectContent>
  </Select>
}

export function DatasetList({ datasets }: { datasets: Dataset[] }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [category, setCategory] = useState('all')
  const summaryStatuses = statuses.filter(value => datasets.some(dataset => dataset.status === value))
  const filtered = datasets.filter(dataset =>
    [dataset.name, dataset.id, dataset.unit].some(value => value.toLowerCase().includes(query.trim().toLowerCase())) &&
    (status === 'all' || status === dataset.status) && (category === 'all' || category === dataset.category),
  )
  function resetFilters() {
    setQuery('')
    setStatus('all')
    setCategory('all')
  }

  return <>
    <div className="breadcrumb">Ruang Kerja Data <ChevronRight /> Dataset</div>
    <div className="page-heading">
      <div><h1>Daftar Dataset</h1><p>Telusuri dataset dan kelola metadata di ruang kerja Anda.</p></div>
      <Button asChild><Link to={registerPath}><Plus /> Registrasi Dataset</Link></Button>
    </div>
    <div className="stats">
      {[['Total Dataset', datasets.length], ...summaryStatuses.map(value => [value, datasets.filter(dataset => dataset.status === value).length])].map(([label, count]) => (
        <Card key={label}><CardContent className="stat"><div><p>{label}</p><strong>{count}</strong></div><span><Files size={18} /></span></CardContent></Card>
      ))}
    </div>
    <Card className="dataset-table">
      <CardContent className="p-0">
        <div className="table-intro"><h2>Dataset ruang kerja</h2><p role="status">Menampilkan {filtered.length} dari {datasets.length} dataset</p></div>
        <div className="filters">
          <label className="search"><Search size={17} /><Input aria-label="Cari dataset" placeholder="Cari nama, ID, atau unit produsen" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <Filter label="Filter kategori" all="Semua kategori" options={categories} value={category} set={setCategory} />
          <Filter label="Filter status" all="Semua status" options={statuses} value={status} set={setStatus} />
          <Button variant="outline" onClick={resetFilters}>Reset filter</Button>
        </div>
        {filtered.length ? <div className="table-scroll" role="region" aria-label="Tabel dataset" tabIndex={0}>
          <Table className="min-w-[750px]">
            <TableHeader><TableRow>{['Nama dataset', 'Kategori', 'Status', 'Akses', 'Diperbarui'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{filtered.map(dataset => <TableRow key={dataset.id}>
              <TableCell><Link className="dataset-link" to={detailPath + '/' + dataset.id}>{dataset.name}</Link><small className="row-caption"><code>{dataset.id}</code> · {dataset.unit}</small></TableCell>
              <TableCell>{dataset.category}</TableCell>
              <TableCell><Status value={dataset.status} /></TableCell>
              <TableCell>{dataset.access}</TableCell>
              <TableCell>{dataset.date}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div> : <div className="empty-results"><h3>Tidak ada dataset yang cocok</h3><p>Coba kata kunci lain atau reset filter.</p></div>}
      </CardContent>
    </Card>
  </>
}

const tabs = ['Ringkasan', 'Data', 'Metadata', 'Standar & Referensi', 'Kualitas', 'Akses & Publikasi', 'Riwayat']

export function DatasetDetail({ datasets, save, state }: {
  datasets: Dataset[]
  save: (id: string, metadata: Metadata) => boolean
  state: Production
}) {
  const { objectId } = useParams()
  const [search] = useSearchParams()
  const requestedTab = search.get('tab')
  const initialTab = requestedTab === 'metadata' ? 'Metadata' : requestedTab === 'history' ? 'Riwayat' : requestedTab === 'data' ? 'Data' : 'Ringkasan'
  const dataset = datasets.find(item => item.id === objectId)
  if (!dataset) return <Feedback title="Dataset tidak ditemukan">
    <p>Periksa ID dataset atau kembali ke daftar.</p>
    <Button asChild variant="outline"><Link to={listPath}><ArrowLeft /> Kembali ke daftar</Link></Button>
  </Feedback>
  const rows = versionRows[dataset.id]
  const submissions = datasetSubmissions(state, dataset.id)
  const submission = submissions[0]
  const selectedSubmission = submissions.find(item => item.id === search.get('submission')) ?? submission
  const version = selectedSubmission && state.versions[selectedSubmission.versionId]
  const inspection = submission && state.inspections[submission.id]
  const correction = inspection?.status === 'Temuan diterbitkan'
  const findings = submissions.flatMap(item => submissionFindings(state, item.id))
  const catalogEntry = state.catalog['CAT-' + dataset.id]
  return <>
    <div className="breadcrumb">Ruang Kerja Data <ChevronRight /> <Link to={listPath}>Dataset</Link> <ChevronRight /> <code>{dataset.id}</code></div>
    <div className="page-heading">
      <div><div className="dataset-id"><code>{dataset.id}</code><Status value={dataset.status} /></div><h1>{dataset.name}</h1><p>{dataset.unit} · {dataset.category}{dataset.version && ' · ' + dataset.version}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link to={listPath}><ArrowLeft /> Kembali ke daftar</Link></Button>
        {(dataset.status === 'Draf' || correction) && <Button asChild><Link to={submitPath + '/' + dataset.id}>{correction ? 'Perbaiki dataset' : 'Siapkan penyampaian'}</Link></Button>}
      </div>
    </div>
    <Tabs key={dataset.id + initialTab} defaultValue={initialTab}>
      <div className="tabs-scroll"><TabsList aria-label="Bagian detail dataset">{tabs.map(tab => <TabsTrigger key={tab} value={tab}>{tab}</TabsTrigger>)}</TabsList></div>
      {tabs.map(tab => <TabsContent key={tab} value={tab}>
        <Card><CardContent className="detail-panel">
          <h2>{tab}</h2>
          {tab === 'Ringkasan' && <><p>{dataset.description}</p><dl><dt>Produsen</dt><dd>{dataset.unit}</dd><dt>Kategori</dt><dd>{dataset.category}</dd><dt>Sumber</dt><dd>{dataset.source}</dd></dl></>}
          {tab === 'Data' && (version ? <>
            {submissions.length > 1 && <nav className="flex flex-wrap gap-3" aria-label="Versi dataset">
              {submissions.map(item => <Link key={item.id} className="dataset-link" aria-current={item.id === selectedSubmission.id ? 'true' : undefined}
                to={detailPath + '/' + dataset.id + '?tab=data&submission=' + encodeURIComponent(item.id)}>v{versionNumber(state, item)}</Link>)}
            </nav>}
            <p className="break-all">v{versionNumber(state, selectedSubmission)} · {version.fileName} · {version.rows.length} baris · {version.columns.length} kolom</p>
            <CsvPreview {...version} />
            <p>Menampilkan {Math.min(5, version.rows.length)} baris pertama.</p>
          </> : rows ? <>
            <p>Pratinjau sintetis {dataset.version}. Skema: periode (teks), wilayah (teks), jumlah (bilangan bulat).</p>
            <Table><TableHeader><TableRow><TableHead>Periode</TableHead><TableHead>Kode wilayah</TableHead><TableHead>Jumlah</TableHead></TableRow></TableHeader>
              <TableBody>{rows.map(([period, region, count]) => <TableRow key={period}><TableCell>{period}</TableCell><TableCell>{region || 'Kosong'}</TableCell><TableCell>{count}</TableCell></TableRow>)}</TableBody>
            </Table>
          </> : <p>Belum ada pratinjau data.</p>)}
          {tab === 'Metadata' && <MetadataForm dataset={dataset} save={save} />}
          {tab === 'Standar & Referensi' && <p>{dataset.standard || 'Belum ada standar yang dipilih. Pilih standar simulasi pada tab Metadata.'}</p>}
          {tab === 'Kualitas' && <>
            <p>{inspection?.status || (rows && !version ? 'Contoh skenario simulasi: 15 kode wilayah kosong. Pratinjau menampilkan satu contoh.' : 'Belum ada hasil pemeriksaan kualitas.')}</p>
            {findings.length > 0 && submissions.map(item => {
              const related = submissionFindings(state, item.id)
              return related.length > 0 && <div key={item.id}><h3 className="font-semibold">Temuan v{versionNumber(state, item)}</h3><FindingList findings={related} /></div>
            })}
          </>}
          {tab === 'Akses & Publikasi' && <>
            <p>Klasifikasi akses simulasi: <strong>{catalogEntry?.metadata.access ?? dataset.access}</strong>.</p>
            <p>Status entri katalog: {catalogEntry?.status ?? 'Belum didaftarkan'}.</p>
            {catalogEntry?.status === 'Terbit' && <Link className="dataset-link" to={publicDatasetPath + '/' + catalogEntry.id}>Buka dataset publik</Link>}
          </>}
          {tab === 'Riwayat' && (submission ? <>
            {submissions.map(item => {
              const review = state.inspections[item.id]
              const number = versionNumber(state, item)
              return <div key={item.id} className="grid gap-1 border-b border-border pb-3">
                <p><strong>{number === 1 ? 'Dataset diajukan' : 'Dataset diajukan ulang'}</strong> · v{number} · {displayDate(item.submittedAt)}</p>
                <p>Referensi penyampaian: <code>{item.id}</code></p>
                {item.notes && <p className="whitespace-pre-wrap break-words">{item.notes}</p>}
                {review && <p><strong>{review.status}</strong>{review.decidedAt && ' · ' + displayDate(review.decidedAt)}{review.notes && ' · ' + review.notes}</p>}
              </div>
            })}
            {dataset.createdAt && <p>Draf dibuat · {displayDate(dataset.createdAt)}</p>}
          </> : <p>{dataset.version || 'Draf dibuat'} · {dataset.date}</p>)}
        </CardContent></Card>
      </TabsContent>)}
    </Tabs>
  </>
}

function MetadataForm({ dataset, save }: { dataset: Dataset; save: (id: string, metadata: Metadata) => boolean }) {
  const [category, setCategory] = useState(dataset.category)
  const [standard, setStandard] = useState(dataset.standard)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim()
    const description = String(data.get('description')).trim()
    const valid = Boolean(name && description)
    const saved = valid && save(dataset.id, { name, description, category, standard })
    setError(!saved)
    setMessage(saved ? 'Metadata disimpan.' : valid ? 'Penyimpanan lokal gagal. Coba lagi.' : 'Isi nama dan deskripsi dataset.')
  }
  return <form className="metadata-form" onSubmit={submit}>
    <label>Nama dataset<Input required maxLength={140} name="name" defaultValue={dataset.name} /></label>
    <label>Deskripsi<Textarea required maxLength={600} name="description" defaultValue={dataset.description} /></label>
    <div><p>Kategori</p><Filter label="Kategori metadata" options={categories} value={category} set={setCategory} /></div>
    <div><p>Standar simulasi</p><Filter label="Standar simulasi" placeholder="Pilih standar" options={standards} value={standard} set={setStandard} /></div>
    <div><Button type="submit">Simpan metadata</Button></div>
    <p role={error ? 'alert' : 'status'} className={error ? 'text-destructive' : 'text-emerald-800'}>{message}</p>
  </form>
}
