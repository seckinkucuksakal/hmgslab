/** Uygulama URL yolları — tek kaynak */
export const routes = {
  landing: '/',
  home: '/home',
  denemeler: '/denemeler',
  denemeLobi: (examId: string) => `/denemeler/${examId}/lobi`,
  denemeSiralama: (examId: string) => `/denemeler/${examId}/siralama`,
  sonuclar: '/sonuclar',
  sonucDetay: (attemptId: string) => `/sonuclar/${attemptId}`,
  performans: '/performans',
  profil: '/profil',
  paketler: '/paketler',
  sinav: (attemptId: string) => `/sinav/${attemptId}`,
  sinavTamamlandi: (attemptId: string) => `/sinav/${attemptId}/tamamlandi`,
  sinavSonuc: (attemptId: string) => `/sinav/${attemptId}/sonuc`,
  giris: '/giris',
  kayit: '/kayit',
  sifremiUnuttum: '/sifremi-unuttum',
  sifreSifirla: '/sifre-sifirla',
  yonetim: '/yonetim',
  yonetimSorular: '/yonetim/sorular',
  yonetimSoruYeni: '/yonetim/sorular/yeni',
  yonetimSoruDuzenle: (questionId: string) =>
    `/yonetim/sorular/${questionId}/duzenle`,
  yonetimDersler: '/yonetim/dersler',
  yonetimDenemeler: '/yonetim/denemeler',
  yonetimDenemeYeni: '/yonetim/denemeler/yeni',
  yonetimDenemeDuzenle: (examId: string) => `/yonetim/denemeler/${examId}`,
  yonetimOdemeler: '/yonetim/odemeler',
  kvkk: '/kvkk',
  gizlilik: '/gizlilik',
  cerezPolitikasi: '/cerez-politikasi',
  kullanimKosullari: '/kullanim-kosullari',
  mesafeliSatis: '/mesafeli-satis-sozlesmesi',
  onBilgilendirme: '/on-bilgilendirme-formu',
  iptalIade: '/iptal-ve-iade-kosullari',
} as const

/** Router state for links into a result page, so "back" returns here. */
export function fromHere(): { from: string } {
  return { from: window.location.pathname + window.location.search }
}

/** Label for the back link on a result page, by the page it came from. */
export function backLabel(from: string): string {
  const path = from.split('?')[0]
  if (path === routes.home) return 'Ana sayfa'
  if (path.startsWith(routes.denemeler)) return 'Denemeler'
  if (path.startsWith(routes.performans)) return 'Performans'
  return 'Sonuçlar'
}
