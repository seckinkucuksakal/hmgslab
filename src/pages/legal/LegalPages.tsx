import { LegalPageLayout } from '../../components/layout/LegalPageLayout'

export function KvkkPage() {
  return <LegalPageLayout title="KVKK Aydınlatma Metni" />
}

export function GizlilikPage() {
  return <LegalPageLayout title="Gizlilik Politikası" />
}

export function CerezPolitikasiPage() {
  return (
    <LegalPageLayout title="Çerez Politikası">
      <p className="rounded-md border border-gray-200 bg-white px-4 py-3 text-gray-600">
        Bu metin hukuk danışmanı tarafından hazırlanacaktır.
      </p>
      <p>
        HMGSlab şu an yalnızca oturum yönetimi ve temel site işlevleri için
        gerekli teknolojileri kullanmaktadır. Reklam, pazarlama veya davranışsal
        izleme amaçlı üçüncü taraf çerezler kullanılmamaktadır.
      </p>
      <p>
        Çerez bildirimi tercihiniz, tarayıcınızda yalnızca bildirimin
        görüntülendiğini kaydeden bir değer olarak saklanır; e-posta, şifre veya
        kimlik bilgisi içermez.
      </p>
    </LegalPageLayout>
  )
}

export function KullanimKosullariPage() {
  return <LegalPageLayout title="Kullanım Koşulları" />
}

/*
 * Sales pages required for selling online in Türkiye (6502 sayılı TKHK,
 * Mesafeli Sözleşmeler Yönetmeliği). Only the outline is here: every section
 * marked "Doldurulacak" must be written and approved by a lawyer / mali
 * müşavir before live payments.
 */

type OutlineSection = { title: string; items: string[] }

function LegalOutline({ intro, sections }: { intro: string; sections: OutlineSection[] }) {
  return (
    <>
      <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
        Taslak: Bu metin hukuk danışmanı tarafından hazırlanıp onaylanacaktır. Köşeli parantez içindeki
        alanlar doldurulmadan canlı satışa geçilmemelidir.
      </p>
      <p>{intro}</p>
      {sections.map((section, index) => (
        <section key={section.title}>
          <h2 className="text-base font-semibold text-gray-900">
            {index + 1}. {section.title}
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

const SELLER_ITEMS = [
  'Satıcı unvanı: [Doldurulacak]',
  'Adres: [Doldurulacak]',
  'Telefon: [Doldurulacak]',
  'E-posta: [Doldurulacak]',
  'MERSİS / Vergi dairesi ve numarası: [Doldurulacak]',
]

const SERVICE_ITEMS = [
  'Hizmet: HMGS hazırlık amaçlı çevrimiçi deneme sınavına katılım hakkı (dijital hizmet).',
  'Her satın alma tek bir denemeye kayıt sağlar; deneme sınavın sayfasında belirtilen tarih, süre ve soru sayısıyla sunulur.',
  'Canlı denemelerde sınav başladıktan sonra 10 dakika içinde giriş yapılmazsa katılım hakkı kullanılmış sayılır.',
  'Sonuçlar ve cevap incelemesi, denemede belirtilen saatte açıklanır.',
]

export function MesafeliSatisPage() {
  return (
    <LegalPageLayout title="Mesafeli Satış Sözleşmesi">
      <LegalOutline
        intro="İşbu sözleşme, alıcının HMGSlab üzerinden elektronik ortamda satın aldığı hizmete ilişkin tarafların hak ve yükümlülüklerini düzenler."
        sections={[
          { title: 'Taraflar', items: [...SELLER_ITEMS, 'Alıcı: Satın alma sırasında hesabında kayıtlı ad ve e-posta bilgileriyle tanımlanan kullanıcı.'] },
          { title: 'Sözleşmenin konusu', items: SERVICE_ITEMS },
          { title: 'Fiyat ve ödeme', items: [
            'Hizmet bedeli, satın alma ekranında gösterilen Türk lirası tutardır; vergiler dahildir. [KDV oranı ve gösterimi: Doldurulacak]',
            'Ödeme, PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş. altyapısıyla kredi/banka kartı ile alınır. Kart bilgileri HMGSlab tarafından görülmez ve saklanmaz.',
            'Fatura: [e-Arşiv fatura düzenleme şekli ve iletimi: Doldurulacak]',
          ] },
          { title: 'Hizmetin ifası', items: [
            'Ödeme onaylandığında deneme kaydı anında hesaba tanımlanır.',
            'Hizmet elektronik ortamda, alıcının hesabı üzerinden sunulur; fiziki teslimat yoktur.',
          ] },
          { title: 'Cayma hakkı', items: [
            'Mesafeli Sözleşmeler Yönetmeliği uyarınca elektronik ortamda anında ifa edilen hizmetlerde, alıcının ifaya başlanmasına açık onayı ile cayma hakkı kullanılamaz. [Kapsam ve istisna metni: Doldurulacak]',
            'Ayrıntılar İptal ve İade Koşulları sayfasında yer alır.',
          ] },
          { title: 'Tarafların hak ve yükümlülükleri', items: ['[Doldurulacak]'] },
          { title: 'Uyuşmazlıkların çözümü', items: [
            'Şikâyet ve itirazlar için parasal sınırlar dahilinde alıcının yerleşim yerindeki tüketici hakem heyetine veya tüketici mahkemesine başvurulabilir. [Doldurulacak]',
          ] },
          { title: 'Yürürlük', items: ['Alıcı, satın alma ekranında bu sözleşmeyi elektronik ortamda onayladığı anda sözleşme yürürlüğe girer. Onay tarihi ve sürümü sipariş kaydında saklanır.'] },
        ]}
      />
    </LegalPageLayout>
  )
}

export function OnBilgilendirmePage() {
  return (
    <LegalPageLayout title="Ön Bilgilendirme Formu">
      <LegalOutline
        intro="Bu form, sözleşme kurulmadan önce alıcının satıcı ve hizmet hakkında bilgilendirilmesi amacıyla sunulur."
        sections={[
          { title: 'Satıcı bilgileri', items: SELLER_ITEMS },
          { title: 'Hizmetin temel nitelikleri', items: SERVICE_ITEMS },
          { title: 'Toplam fiyat', items: ['Vergiler dahil toplam bedel satın alma ekranında gösterilir. Ek bir masraf alınmaz. [Doldurulacak]'] },
          { title: 'Ödeme ve ifa', items: [
            'Ödeme PayTR güvenli ödeme sayfası üzerinden kartla yapılır.',
            'Ödeme onaylandığında hizmet anında hesaba tanımlanır.',
          ] },
          { title: 'Cayma hakkı', items: ['Anında ifa edilen dijital hizmetlerde, alıcının açık onayıyla cayma hakkı kullanılamaz. [Doldurulacak]'] },
          { title: 'Şikâyet ve başvuru', items: ['Başvuru kanalları: [Doldurulacak]', 'Tüketici hakem heyeti ve tüketici mahkemesi bilgisi: [Doldurulacak]'] },
        ]}
      />
    </LegalPageLayout>
  )
}

export function IptalIadePage() {
  return (
    <LegalPageLayout title="İptal ve İade Koşulları">
      <LegalOutline
        intro="Bu sayfa, satın alınan deneme haklarının iptal ve iade koşullarını açıklar."
        sections={[
          { title: 'Cayma hakkı istisnası', items: ['Deneme kaydı ödeme onayıyla anında tanımlandığından, alıcının açık onayıyla cayma hakkı kullanılamaz. [Doldurulacak]'] },
          { title: 'Canlı denemeye katılmama', items: [
            'Sınav başladıktan sonra 10 dakika içinde giriş yapılmazsa katılım hakkı kullanılmış sayılır ve iade edilmez.',
          ] },
          { title: 'İade yapılan durumlar', items: [
            'Denemenin HMGSlab tarafından iptal edilmesi: [Doldurulacak]',
            'HMGSlab kaynaklı teknik arıza nedeniyle sınava girilememesi: [Doldurulacak]',
            'Mükerrer (çift) ödeme: [Doldurulacak]',
          ] },
          { title: 'İade süreci', items: [
            'İade, ödemenin yapıldığı karta PayTR üzerinden yapılır; kartın bankasına yansıma süresi bankaya göre değişir.',
            'Başvuru kanalı ve yanıt süresi: [Doldurulacak]',
          ] },
        ]}
      />
    </LegalPageLayout>
  )
}
