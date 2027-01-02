import { applicant } from './access'

export const listPath = '/workspace/02/datasetlist'
export const detailPath = '/workspace/02/dataset'
export const registerPath = '/workspace/02/datasetnew'
export const submitPath = '/workspace/02/submit'
export const tasksPath = '/workspace/02/datatasks'
export const producerHomePath = '/workspace/02/datahome'
export const collectionPath = '/workspace/02/collection'
export const stewardHomePath = '/workspace/03/govhome'
export const queuePath = '/workspace/03/inspectqueue'
export const inspectPath = '/workspace/03/inspect'
export const findingsPath = '/workspace/03/findings'
export const inspectionHistoryPath = '/workspace/03/inspecthistory'
export const catalogAdminPath = '/workspace/03/catalogadmin'
export const catalogDetailPath = '/workspace/03/catalogdetail'
export const catalogReviewPath = '/workspace/03/catalogreview'
export const publicHomePath = '/public/pubhome'
export const publicCatalogPath = '/public/pubcatalog'
export const publicDatasetPath = '/public/pubdataset'
export const publicRequestPath = '/public/pubrequest'
export const publicStatusPath = '/public/pubstatus'
export const accessQueuePath = '/workspace/03/accessqueue'
export const accessReviewPath = '/workspace/03/accessreview'
export const accessPolicyPath = '/workspace/03/accesspolicy'
export const activeAccessPath = '/workspace/03/activeaccess'

export const workspaces = [
  { key: 'public', role: 'Pengguna Data Eksternal', user: applicant.name, title: 'Portal Publik', base: '/public', home: 'pubhome', groups: [
    { title: '', links: [['Beranda', 'pubhome'], ['Katalog Data', 'pubcatalog'], ['Layanan Data', 'pubrequest']] },
  ] },
  { key: 'producer', role: 'Produsen Data', user: 'Raka Putra', title: 'Ruang Kerja Data', base: '/workspace/02', home: 'datahome', groups: [
    { title: 'Ruang kerja', links: [['Beranda', 'datahome'], ['Tugas Saya', 'datatasks'], ['Dataset', 'datasetlist'], ['Pengumpulan Data', 'collection']] },
  ] },
  { key: 'steward', role: 'Wali Data Sektoral', user: 'Dara Wibawa', title: 'Tata Kelola Data', base: '/workspace/03', home: 'govhome', groups: [
    { title: '', links: [['Beranda', 'govhome']] },
    { title: 'Pemeriksaan Data', links: [['Antrean Pemeriksaan', 'inspectqueue'], ['Temuan Pemeriksaan', 'findings'], ['Riwayat Pemeriksaan', 'inspecthistory']] },
    { title: 'Katalog & Akses', links: [['Entri Katalog', 'catalogadmin'], ['Permohonan Akses', 'accessqueue'], ['Kebijakan Akses', 'accesspolicy'], ['Akses Aktif dan Riwayat', 'activeaccess']] },
  ] },
]
