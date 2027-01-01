import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { eligibleSubmission } from './catalog'
import { Feedback, Filter } from './DatasetPages'
import type { Dataset } from './datasets'
import { catalogStatuses, displayDate, versionNumber, type CatalogEntry, type Production } from './production'
import { CatalogMetadataView } from './PublicCatalog'
import { catalogAdminPath, catalogDetailPath, catalogReviewPath, inspectPath, publicDatasetPath } from './routes'

export type CatalogAction = { kind: 'create'; datasetId: string }
  | { kind: 'review'; entryId: string }
  | { kind: 'publish'; entryId: string; checksPassed: boolean }

type ChangeCatalog = (action: CatalogAction) => string

export function CatalogAdmin({ datasets, state, change }: { datasets: Dataset[]; state: Production; change: ChangeCatalog }) {
  const [status, setStatus] = useState('all')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const entries = Object.values(state.catalog).filter(entry => status === 'all' || status === entry.status)
  const eligible = datasets.flatMap(dataset => {
    const submission = eligibleSubmission(state, dataset)
    return submission ? [{ dataset, submission }] : []
  })

  return <>
    <div className="page-heading"><div><h1>Entri Katalog</h1><p>Siapkan metadata dari dataset yang telah selesai diperiksa.</p></div></div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel">
        <h2>Daftar entri</h2>
        <Filter label="Status publikasi" all="Semua status" options={[...catalogStatuses]} value={status} set={setStatus} />
        {entries.length ? <div className="table-scroll" role="region" aria-label="Daftar entri katalog" tabIndex={0}>
          <Table className="min-w-[560px]">
            <TableHeader><TableRow><TableHead>Entri</TableHead><TableHead>Produsen</TableHead><TableHead>Akses</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>{entries.map(entry => <TableRow key={entry.id}>
              <TableCell className="max-w-72 whitespace-normal break-words"><Link className="dataset-link" to={catalogDetailPath + '/' + entry.id}>{entry.metadata.name}</Link>
                <small className="row-caption">{entry.id}</small></TableCell>
              <TableCell>{entry.metadata.unit}</TableCell><TableCell>{entry.metadata.access}</TableCell><TableCell>{entry.status}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div> : <p role="status">Belum ada entri yang cocok.</p>}
      </CardContent></Card>
      <Card><CardContent className="detail-panel">
        <h2>Dataset siap didaftarkan</h2>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {eligible.length ? <ul className="grid gap-2">{eligible.map(({ dataset, submission }) => <li key={dataset.id}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
          <div><p className="font-semibold">{dataset.name}</p><p className="text-muted-foreground">{dataset.unit} · v{versionNumber(state, submission)}</p></div>
          <Button variant="outline" aria-label={'Buat entri untuk ' + dataset.name} onClick={() => {
            const problem = change({ kind: 'create', datasetId: dataset.id })
            if (problem) setError(problem)
            else navigate(catalogDetailPath + '/CAT-' + dataset.id)
          }}>Buat entri</Button>
        </li>)}</ul> : <p>Belum ada dataset selesai diperiksa yang dapat didaftarkan.</p>}
      </CardContent></Card>
    </div>
  </>
}

export function CatalogEntryPage({ state, review, change }: { state: Production; review?: boolean; change: ChangeCatalog }) {
  const { objectId } = useParams()
  const entry = objectId && Object.hasOwn(state.catalog, objectId) ? state.catalog[objectId] : undefined
  if (!entry) return <Feedback title="Entri katalog tidak ditemukan">
    <Button asChild variant="outline"><Link to={catalogAdminPath}>Kembali ke entri katalog</Link></Button>
  </Feedback>
  return <EntryContent key={entry.id + Boolean(review)} entry={entry} state={state} review={Boolean(review)} change={change} />
}

function EntryContent({ entry, state, review, change }: { entry: CatalogEntry; state: Production; review: boolean; change: ChangeCatalog }) {
  const navigate = useNavigate()
  const [metadata, setMetadata] = useState(false)
  const [source, setSource] = useState(false)
  const [access, setAccess] = useState(false)
  const [error, setError] = useState('')
  const checksPassed = metadata && source && access
  const submission = state.submissions[entry.submissionId]
  const detail = catalogDetailPath + '/' + entry.id
  const publicDetail = publicDatasetPath + '/' + entry.id

  return <>
    <div className="breadcrumb"><Link to={catalogAdminPath}>Entri Katalog</Link> / {review ? <Link to={detail}>{entry.id}</Link> : entry.id}{review && ' / Review Publikasi'}</div>
    <div className="page-heading"><div>
      <Badge variant="outline" className="mb-2">{entry.status}</Badge>
      <h1>{review ? 'Review Publikasi' : entry.metadata.name}</h1>
      {review && <p>{entry.metadata.name}</p>}
    </div>
    {!review && (entry.status === 'Terbit'
      ? <Button asChild><Link to={publicDetail}>Buka dataset publik</Link></Button>
      : <Button asChild><Link to={catalogReviewPath + '/' + entry.id}>Buka review publikasi</Link></Button>)}</div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel">
        <h2>{review ? 'Pratinjau metadata publik' : 'Metadata entri'}</h2>
        <CatalogMetadataView metadata={entry.metadata} />
        {review && <p>{entry.metadata.access === 'Terbuka'
          ? 'Metadata dan baris CSV sintetis akan tersedia setelah publikasi.'
          : 'Publikasi menampilkan metadata. Baris CSV tetap terkunci.'}</p>}
      </CardContent></Card>
      {review && entry.status !== 'Terbit' && <Card><CardContent className="detail-panel">
        <h2>Kelengkapan dan keputusan</h2>
        {entry.status === 'Draf' ? <div>
          <Button onClick={() => setError(change({ kind: 'review', entryId: entry.id }))}>Mulai review publikasi</Button>
        </div> : <>
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">Daftar periksa publikasi simulasi</legend>
            <label className="flex items-center gap-2"><input type="checkbox" checked={metadata} onChange={event => setMetadata(event.target.checked)} /> Metadata publik telah diperiksa</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={source} onChange={event => setSource(event.target.checked)} /> Produsen, sumber, dan standar telah diperiksa</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={access} onChange={event => setAccess(event.target.checked)} /> Tampilan publik sesuai kelas akses</label>
          </fieldset>
          <div><AlertDialog>
            <AlertDialogTrigger asChild><Button disabled={!checksPassed}>Terbitkan entri</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Terbitkan entri katalog?</AlertDialogTitle>
                <AlertDialogDescription>Entri akan muncul di katalog publik simulasi pada browser ini dengan akses {entry.metadata.access.toLowerCase()}.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction onClick={() => {
                  const problem = change({ kind: 'publish', entryId: entry.id, checksPassed })
                  if (problem) setError(problem)
                  else navigate(detail)
                }}>Konfirmasi publikasi</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog></div>
        </>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
      </CardContent></Card>}
      <Card><CardContent className="detail-panel">
        <h2>Versi dan riwayat publikasi</h2>
        {submission && <Link className="dataset-link" to={inspectPath + '/' + entry.datasetId + '?' + new URLSearchParams({ submission: submission.id })}>
          Lihat pemeriksaan v{versionNumber(state, submission)}
        </Link>}
        <ul className="grid gap-1">
          <li>Draf dibuat · {displayDate(entry.createdAt)}</li>
          {entry.reviewedAt && <li>Review dimulai · {displayDate(entry.reviewedAt)}</li>}
          {entry.publishedAt && <li>Entri terbit · {displayDate(entry.publishedAt)}</li>}
        </ul>
        {review && entry.status === 'Terbit' && <Link className="dataset-link" to={publicDetail}>Buka dataset publik</Link>}
      </CardContent></Card>
    </div>
  </>
}
