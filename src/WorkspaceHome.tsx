import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Dataset } from './datasets'
import { datasetSubmissions, type Production } from './production'
import { accessQueuePath, activeAccessPath, catalogAdminPath, collectionPath, detailPath, listPath, queuePath, registerPath, submitPath, tasksPath } from './routes'

export function WorkspaceHome({ steward, datasets, state }: { steward?: boolean; datasets: Dataset[]; state: Production }) {
  const actions = steward ? [
    { title: 'Antrean Pemeriksaan', count: datasets.filter(item => ['Diajukan', 'Diajukan ulang', 'Dalam pemeriksaan'].includes(item.status)).length, path: queuePath },
    { title: 'Entri Katalog', count: Object.keys(state.catalog).length, path: catalogAdminPath },
    { title: 'Permohonan Akses', count: Object.values(state.requests).filter(item => ['Diajukan', 'Dalam review'].includes(item.status)).length, path: accessQueuePath },
    { title: 'Grant menunggu aktivasi', count: Object.values(state.grants).filter(item => item.status === 'Menunggu aktivasi').length, path: activeAccessPath },
  ] : [
    { title: 'Dataset', count: datasets.length, path: listPath },
    { title: 'Draf siap disiapkan', count: datasets.filter(item => item.status === 'Draf').length, path: collectionPath },
    { title: 'Tugas perbaikan', count: datasets.filter(dataset => {
      const [latest] = datasetSubmissions(state, dataset.id)
      return latest && state.inspections[latest.id]?.status === 'Temuan diterbitkan'
    }).length, path: tasksPath },
  ]
  return <>
    <div className="page-heading">
      <div><h1>{steward ? 'Beranda Tata Kelola' : 'Beranda Ruang Kerja'}</h1>
        <p>{steward ? 'Lanjutkan pemeriksaan, publikasi, atau pemberian akses pada data sintetis.' : 'Siapkan dataset sintetis dan tindak lanjuti temuan pemeriksaan.'}</p>
      </div>
      {!steward && <Button asChild><Link to={registerPath}>Registrasi Dataset</Link></Button>}
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {actions.map(action => <Card key={action.path}><CardContent className="grid gap-2">
        <h2>{action.title}</h2><p className="text-2xl font-semibold">{action.count}</p>
        <Link className="dataset-link inline-flex w-fit items-center gap-2" aria-label={'Buka ' + action.title} to={action.path}>Buka <ArrowRight size={16} aria-hidden="true" /></Link>
      </CardContent></Card>)}
    </div>
  </>
}

export function Collection({ datasets }: { datasets: Dataset[] }) {
  const drafts = datasets.filter(item => item.status === 'Draf')
  return <>
    <div className="page-heading"><div><h1>Pengumpulan Data</h1><p>Pilih draf untuk menyiapkan penyampaian CSV sintetis.</p></div>
      <Button asChild><Link to={registerPath}>Registrasi Dataset</Link></Button>
    </div>
    <Card><CardContent className="detail-panel">
      <h2>Draf dataset</h2>
      {drafts.length ? <ul className="grid gap-4">{drafts.map(dataset => <li className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3" key={dataset.id}>
        <div><Link className="dataset-link" to={detailPath + '/' + dataset.id}>{dataset.name}</Link><p className="text-muted-foreground">{dataset.id} · {dataset.unit}</p></div>
        <Button asChild variant="outline"><Link to={submitPath + '/' + dataset.id} aria-label={'Siapkan penyampaian ' + dataset.name}>Siapkan penyampaian</Link></Button>
      </li>)}</ul> : <p>Belum ada draf dataset.</p>}
      <Link className="dataset-link w-fit" to={tasksPath}>Lihat tugas perbaikan</Link>
    </CardContent></Card>
  </>
}
