import { useState } from 'react'
import { ArrowLeft, ArrowRight, Database, Download, LockKeyhole } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { downloadCsv, publicCsv, type PublicEntry } from './catalog'
import { applicant, requestFor } from './access'
import { CsvPreview } from './CsvPreview'
import { Feedback, Filter } from './DatasetPages'
import { displayDate, type CatalogMetadata, type Production } from './production'
import { publicCatalogPath, publicDatasetPath, publicRequestPath, publicStatusPath } from './routes'

export function CatalogMetadataView({ metadata }: { metadata: CatalogMetadata }) {
  return <>
    <p className="whitespace-pre-wrap break-words">{metadata.description}</p>
    <dl>
      <dt>Produsen</dt><dd>{metadata.unit}</dd>
      <dt>Kategori</dt><dd>{metadata.category}</dd>
      <dt>Sumber</dt><dd className="break-words">{metadata.source}</dd>
      <dt>Standar</dt><dd>{metadata.standard}</dd>
      <dt>Akses</dt><dd>{metadata.access}</dd>
    </dl>
  </>
}

function CatalogCards({ entries }: { entries: PublicEntry[] }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {entries.map(entry => <Card key={entry.id}>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap justify-between gap-2">
          <Database size={18} className="text-primary" aria-hidden="true" />
          <Badge variant="outline">{entry.metadata.access}</Badge>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{entry.metadata.category} · {entry.metadata.unit}</p>
          <h2 className="mt-1 break-words"><Link to={publicDatasetPath + '/' + entry.id} className="dataset-link">{entry.metadata.name}</Link></h2>
        </div>
        <p className="line-clamp-3 break-words text-muted-foreground">{entry.metadata.description}</p>
        <p className="text-xs text-muted-foreground">Terbit {displayDate(entry.publishedAt)}</p>
      </CardContent>
    </Card>)}
  </div>
}

export function PublicHome({ entries }: { entries: PublicEntry[] }) {
  return <>
    <div className="page-heading">
      <div><h1>Portal Data Publik</h1><p>Temukan dataset sintetis yang diterbitkan dalam katalog simulasi.</p></div>
      <Button asChild><Link to={publicCatalogPath}>Jelajahi katalog <ArrowRight /></Link></Button>
    </div>
    <h2 className="mb-3">Dataset terbaru</h2>
    {entries.length ? <CatalogCards entries={entries.slice(0, 3)} /> :
      <Feedback title="Belum ada dataset terbit"><p>Dataset akan muncul setelah publikasi disetujui dalam simulasi.</p></Feedback>}
  </>
}

export function PublicCatalog({ entries }: { entries: PublicEntry[] }) {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const category = params.get('category') ?? 'all'
  const unit = params.get('unit') ?? 'all'
  const access = params.get('access') ?? 'all'
  const categories = [...new Set(entries.map(entry => entry.metadata.category))].sort()
  const units = [...new Set(entries.map(entry => entry.metadata.unit))].sort()
  const filtered = entries.filter(({ id, metadata }) =>
    [id, metadata.name, metadata.description, metadata.unit].some(value => value.toLowerCase().includes(query.trim().toLowerCase())) &&
    (category === 'all' || category === metadata.category) && (unit === 'all' || unit === metadata.unit) &&
    (access === 'all' || access === metadata.access),
  )
  const pageSize = 6
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const requestedPage = Number(params.get('page'))
  const page = Number.isInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1
  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value === 'all' || (key === 'page' && value === '1')) next.delete(key)
    else next.set(key, value)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return <>
    <div className="page-heading"><div><h1>Katalog Data</h1><p>Telusuri metadata dataset yang sudah terbit.</p></div></div>
    <div className="mb-4 flex flex-wrap gap-2">
      <Filter label="Kategori katalog" all="Semua kategori" options={categories} value={category} set={value => update('category', value)} />
      <Filter label="Produsen katalog" all="Semua produsen" options={units} value={unit} set={value => update('unit', value)} />
      <Filter label="Akses katalog" all="Semua akses" options={['Terbuka', 'Terbatas']} value={access} set={value => update('access', value)} />
      <Button variant="outline" onClick={() => setParams({})}>Reset pencarian dan filter</Button>
    </div>
    <p role="status" className="mb-4 text-muted-foreground">{filtered.length} dataset{query && ' untuk “' + query + '”'}</p>
    {filtered.length ? <CatalogCards entries={filtered.slice((page - 1) * pageSize, page * pageSize)} /> :
      <Feedback title={entries.length ? 'Tidak ada dataset yang cocok' : 'Belum ada dataset terbit'}>
        <p>{entries.length ? 'Ubah kata kunci atau reset pencarian dan filter.' : 'Katalog akan menampilkan dataset yang telah diterbitkan.'}</p>
      </Feedback>}
    {pageCount > 1 && <nav aria-label="Halaman katalog" className="mt-5 flex flex-wrap items-center gap-3">
      <Button variant="outline" disabled={page === 1} onClick={() => update('page', String(page - 1))}>Sebelumnya</Button>
      <span>Halaman {page} dari {pageCount}</span>
      <Button variant="outline" disabled={page === pageCount} onClick={() => update('page', String(page + 1))}>Berikutnya</Button>
    </nav>}
  </>
}

export function PublicDataset({ entries, state }: { entries: PublicEntry[]; state: Production }) {
  const { objectId } = useParams()
  const entry = entries.find(item => item.id === objectId)
  const [downloadError, setDownloadError] = useState('')
  if (!entry) return <Feedback title="Dataset publik tidak ditemukan">
    <Button asChild variant="outline"><Link to={publicCatalogPath}>Kembali ke katalog</Link></Button>
  </Feedback>

  const csv = publicCsv(state, entry, applicant.id)
  const request = requestFor(state, entry.id)
  return <>
    <div className="breadcrumb"><Link to={publicCatalogPath}>Katalog Data</Link> / {entry.id}</div>
    <div className="page-heading"><div>
      <Badge variant="outline" className="mb-2">{entry.metadata.access}</Badge>
      <h1 className="break-words">{entry.metadata.name}</h1><p>Terbit {displayDate(entry.publishedAt)}</p>
    </div><Button asChild variant="outline"><Link to={publicCatalogPath}><ArrowLeft /> Kembali ke katalog</Link></Button></div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel"><h2>Metadata publik</h2><CatalogMetadataView metadata={entry.metadata} /></CardContent></Card>
      <Card><CardContent className="detail-panel">
        <h2>Akses data</h2>
        {csv ? <>
          {entry.metadata.access === 'Terbatas' && <p>Grant akses aktif untuk {applicant.name}.</p>}
          <p>{csv.rows.length} baris sintetis · Menampilkan {Math.min(5, csv.rows.length)} baris pertama</p>
          <CsvPreview {...csv} />
          <div><Button onClick={() => {
            const data = publicCsv(state, entry, applicant.id)
            if (!data) {
              setDownloadError('Grant akses sudah tidak aktif.')
              return
            }
            let url: string | undefined
            try {
              url = URL.createObjectURL(new Blob([downloadCsv(data)], { type: 'text/csv;charset=utf-8' }))
              const link = document.createElement('a')
              link.href = url
              link.download = entry.id + '.csv'
              link.click()
              setDownloadError('')
            } catch {
              setDownloadError('Unduhan gagal. Coba lagi.')
            } finally {
              if (url) {
                const objectUrl = url
                setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
              }
            }
          }}><Download /> Unduh CSV sintetis</Button></div>
          {downloadError && <p role="alert" className="text-destructive">{downloadError}</p>}
        </> : entry.metadata.access === 'Terbatas' ? <>
          <p className="flex items-center gap-2 font-medium"><LockKeyhole size={16} aria-hidden="true" /> Data terbatas</p>
          <p>Metadata tersedia untuk publik. Akses ke baris dataset memerlukan persetujuan dalam simulasi.</p>
          {!request && <div><Button asChild><Link to={publicRequestPath + '?' + new URLSearchParams({ dataset: entry.id })}>Ajukan akses</Link></Button></div>}
        </> : <p>Pratinjau data belum tersedia.</p>}
        {request && <Link className="dataset-link" to={publicStatusPath + '/' + request.id}>Lihat status permohonan</Link>}
      </CardContent></Card>
    </div>
  </>
}
