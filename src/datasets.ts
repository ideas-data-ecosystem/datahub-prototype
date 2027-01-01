const seeds = [
  { id: 'DS-2026-001', name: 'Statistik Layanan Kementerian Tahun 2026', unit: 'Unit Pelayanan', category: 'Pelayanan', status: 'Draf', access: 'Terbatas', date: '26 Mei 2026', version: 'v1', description: 'Rekap bulanan volume layanan dan wilayah pelayanan dalam satu tahun.' },
  { id: 'DS-2026-002', name: 'Inventaris Fasilitas Pelayanan Publik', unit: 'Unit Sarana', category: 'Infrastruktur', status: 'Tinjauan selesai', access: 'Terbuka', date: '24 Mei 2026', version: 'v1', description: 'Daftar fasilitas pelayanan publik dalam skenario simulasi.' },
  { id: 'DS-2026-003', name: 'Survei Kepuasan Pengguna Layanan', unit: 'Unit Pelayanan', category: 'Pelayanan', status: 'Perlu perbaikan', access: 'Terbatas', date: '22 Mei 2026', version: 'v1', description: 'Rekap tanggapan survei pengguna layanan simulasi.' },
  { id: 'DS-2026-004', name: 'Rekap Pengaduan Masyarakat', unit: 'Unit Pengaduan', category: 'Pengaduan', status: 'Draf', access: 'Terbatas', date: '20 Mei 2026', version: 'v1', description: 'Rekap pengaduan masyarakat dengan kategori simulasi.' },
  { id: 'DS-2026-005', name: 'Daftar Kanal Informasi dan Layanan', unit: 'Unit Komunikasi', category: 'Pelayanan', status: 'Tinjauan selesai', access: 'Terbuka', date: '18 Mei 2026', version: 'v1', description: 'Daftar kanal komunikasi dan layanan dalam skenario simulasi.' },
]

export const datasets = seeds.map(dataset => ({ ...dataset, source: 'Rekap internal simulasi', standard: '' }))
export type Dataset = (typeof datasets)[number] & { createdAt?: string }
export type Metadata = Pick<Dataset, 'name' | 'description' | 'category'> & { standard?: string }
export const categories = [...new Set(datasets.map(dataset => dataset.category))]
export const statuses = [...new Set(datasets.map(dataset => dataset.status)), 'Diajukan', 'Dalam pemeriksaan', 'Diajukan ulang']
export const units = [...new Set(datasets.map(dataset => dataset.unit))]
export const standards = ['Struktur Tabular Simulasi', 'Kode Wilayah Simulasi']
export const versionRows: Record<string, string[][]> = {
  'DS-2026-001': [['2026-01', 'SIM-01', '125'], ['2026-02', '', '98'], ['2026-03', 'SIM-02', '142']],
}

export const storageKey = 'datahub.metadata.v1'
export function readEdits(): Record<string, Metadata> {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    return Object.fromEntries(datasets.flatMap(({ id }) => {
      const edit = raw?.[id]
      return typeof edit?.name === 'string' && edit.name.trim() &&
        typeof edit.description === 'string' && edit.description.trim() && categories.includes(edit.category)
        ? [[id, { name: edit.name, description: edit.description, category: edit.category }]]
        : []
    }))
  } catch {
    return {}
  }
}
