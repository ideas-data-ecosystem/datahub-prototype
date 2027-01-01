import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { CsvPreview } from './CsvPreview'
import { Textarea } from '@/components/ui/textarea'
import { Feedback, Filter, FindingList } from './DatasetPages'
import { csvLimit, parseCsv, type Csv } from './csv'
import { categories, units, versionRows, type Dataset } from './datasets'
import { datasetSubmissions, submissionFindings, validDraft, versionNumber, type Draft, type Production } from './production'
import { detailPath, listPath } from './routes'

export type Upload = Csv & { fileName: string }
const sampleCsv = [
  ['periode', 'kode_wilayah', 'jumlah'],
  ...versionRows['DS-2026-001'],
  ...Array.from({ length: 14 }, (_, index) => ['2026-04', '', String(20 + index)]),
].map(row => row.join(',')).join('\n')

export function RegisterDataset({ register }: { register: (draft: Draft) => string | undefined }) {
  const navigate = useNavigate()
  const [category, setCategory] = useState('')
  const [unit, setUnit] = useState('')
  const [access, setAccess] = useState('')
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const draft = {
      name: String(data.get('name')).trim(), description: String(data.get('description')).trim(),
      source: String(data.get('source')).trim(), category, unit, access,
    }
    if (!validDraft(draft)) {
      setError('Lengkapi nama, deskripsi, unit produsen, kategori, sumber, dan klasifikasi akses.')
      return
    }
    const id = register(draft)
    if (id) navigate(detailPath + '/' + id)
    else setError('Draf gagal disimpan di browser. Coba lagi.')
  }

  return <>
    <div className="breadcrumb"><Link to={listPath}>Dataset</Link><ChevronRight /> Registrasi</div>
    <div className="page-heading"><div><h1>Registrasi Dataset</h1><p>Buat draf untuk dataset sintetis.</p></div></div>
    <Card><CardContent className="detail-panel">
      <form onSubmit={submit} className="metadata-form">
        <label>Nama dataset<Input name="name" required maxLength={140} /></label>
        <label>Deskripsi<Textarea name="description" required maxLength={600} /></label>
        <div><p>Unit produsen</p><Filter label="Unit produsen" placeholder="Pilih unit" options={units} value={unit} set={setUnit} /></div>
        <div><p>Kategori</p><Filter label="Kategori" placeholder="Pilih kategori" options={categories} value={category} set={setCategory} /></div>
        <label>Sumber data<Input name="source" required maxLength={140} /></label>
        <div><p>Klasifikasi akses</p><Filter label="Klasifikasi akses" placeholder="Pilih klasifikasi" options={['Terbatas', 'Terbuka']} value={access} set={setAccess} /></div>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex! flex-wrap gap-2"><Button type="submit">Simpan draf</Button><Button asChild variant="outline"><Link to={listPath}>Batal</Link></Button></div>
      </form>
    </CardContent></Card>
  </>
}

type Submit = (id: string, upload: Upload, notes: string, correctionId?: string) => string

export function SubmitDataset({ datasets, state, submit }: { datasets: Dataset[]; state: Production; submit: Submit }) {
  const { objectId } = useParams()
  const dataset = datasets.find(item => item.id === objectId)
  if (!dataset) return <Feedback title="Dataset tidak ditemukan"><Button asChild variant="outline"><Link to={listPath}>Kembali ke daftar</Link></Button></Feedback>
  const previous = datasetSubmissions(state, dataset.id)[0]
  const correction = previous && state.inspections[previous.id]?.status === 'Temuan diterbitkan' ? previous : undefined
  if (dataset.status !== 'Draf' && !correction) return <Feedback title={previous ? 'Dataset sudah diajukan' : 'Dataset tidak dapat diajukan'}>
    <p>Penyampaian tersedia untuk draf atau dataset yang memiliki temuan perbaikan.</p>
    <Button asChild variant="outline"><Link to={detailPath + '/' + dataset.id}>Kembali ke detail</Link></Button>
  </Feedback>
  return <SubmissionForm key={correction?.id ?? dataset.id} dataset={dataset} submit={submit}
    correctionId={correction?.id} findings={correction ? submissionFindings(state, correction.id) : []}
    version={correction ? versionNumber(state, correction) + 1 : 1} />
}

function SubmissionForm({ dataset, submit, correctionId, findings, version }: {
  dataset: Dataset
  submit: Submit
  correctionId?: string
  findings: ReturnType<typeof submissionFindings>
  version: number
}) {
  const navigate = useNavigate()
  const selection = useRef(0)
  const [upload, setUpload] = useState<Upload>()
  const [reading, setReading] = useState(false)
  const [notes, setNotes] = useState('')
  const [synthetic, setSynthetic] = useState(false)
  const [error, setError] = useState('')
  const detail = detailPath + '/' + dataset.id
  const metadataReady = Boolean(dataset.name.trim() && dataset.description.trim() && dataset.source.trim() && dataset.standard)
  const ready = Boolean(upload && metadataReady && synthetic && !reading && (!correctionId || notes.trim()))

  async function selectFile(file: File | undefined) {
    const current = ++selection.current
    setUpload(undefined)
    setSynthetic(false)
    setError('')
    setReading(Boolean(file))
    if (!file) return
    try {
      if (!file.name.toLowerCase().endsWith('.csv') || file.size > csvLimit) {
        throw new Error('Pilih berkas .csv berukuran paling banyak 64 KiB.')
      }
      const bytes = await file.arrayBuffer()
      if (current !== selection.current) return
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      setUpload({ fileName: file.name, ...parseCsv(text) })
    } catch (cause) {
      if (current === selection.current) setError(cause instanceof Error && cause.constructor === Error ? cause.message : 'Berkas gagal dibaca. Gunakan CSV dengan encoding UTF-8.')
    } finally {
      if (current === selection.current) setReading(false)
    }
  }

  return <>
    <div className="breadcrumb"><Link to={listPath}>Dataset</Link><ChevronRight /><Link to={detail}>{dataset.id}</Link><ChevronRight /> Penyampaian</div>
    <div className="page-heading">
      <div><h1>{correctionId ? 'Perbaikan dan Penyampaian Ulang' : 'Penyampaian Dataset'}</h1><p>{dataset.name}</p></div>
      <Button asChild variant="outline"><Link to={detail}><ArrowLeft /> Kembali ke detail</Link></Button>
    </div>
    <Card><CardContent className="detail-panel">
      {correctionId && <>
        <h2>Temuan pada v{version - 1}</h2>
        <FindingList findings={findings} />
        <Link className="dataset-link" to={detail + '?tab=data'}>Lihat data versi sebelumnya</Link>
      </>}
      <h2>Kesiapan penyampaian</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>{metadataReady ? 'Metadata dan standar siap.' : <Link className="text-primary underline" to={detail + '?tab=metadata'}>Pilih standar dan simpan metadata.</Link>}</li>
        <li>{upload ? 'Struktur CSV valid.' : 'Berkas CSV valid diperlukan.'}</li>
      </ul>
      <div className="metadata-form">
        <label>Berkas CSV<Input type="file" accept=".csv,text/csv" aria-describedby="csv-hint" onChange={event => void selectFile(event.target.files?.[0])} /></label>
        <p id="csv-hint" className="text-muted-foreground">Gunakan data sintetis, format UTF-8, pemisah koma, dan header unik. Maksimum 64 KiB, 20 kolom, 200 baris. Berkas dibaca di browser.</p>
        <a className="text-primary underline" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(sampleCsv)} download="contoh-sintetis.csv">Unduh contoh CSV sintetis</a>
      </div>
      {reading && <p role="status">Membaca CSV…</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {upload && <>
        <h2>Pratinjau baris</h2>
        <p role="status" className="break-all">{upload.fileName} · {upload.rows.length} baris · {upload.columns.length} kolom</p>
        <CsvPreview {...upload} />
        <p className="text-muted-foreground">Menampilkan {Math.min(5, upload.rows.length)} baris pertama.</p>
      </>}
      <div className="metadata-form">
        <label>{correctionId ? 'Catatan perbaikan' : 'Catatan penyampaian (opsional)'}<Textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={500} required={Boolean(correctionId)} /></label>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" checked={synthetic} disabled={!upload} onChange={event => setSynthetic(event.target.checked)} /> Berkas berisi data sintetis.</label>
      <div>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button disabled={!ready}>{correctionId ? 'Ajukan ulang dataset' : 'Ajukan dataset'}</Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Ajukan dataset ini?</AlertDialogTitle>
              <AlertDialogDescription>Versi v{version} dan catatan akan disimpan sebagai penyampaian simulasi di browser ini.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={() => {
                if (!upload || !ready) return
                const problem = submit(dataset.id, upload, notes.trim(), correctionId)
                if (problem) setError(problem)
                else navigate(detail + '?tab=history', { replace: true })
              }}>Konfirmasi penyampaian</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </CardContent></Card>
  </>
}
