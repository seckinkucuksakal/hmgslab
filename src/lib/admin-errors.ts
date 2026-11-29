import type { PostgrestError } from '@supabase/supabase-js'

export function getAdminErrorMessage(error: PostgrestError | Error | null): string {
  if (!error) return 'Bilinmeyen bir hata oluştu.'

  const message = error.message.toLowerCase()

  if (message.includes('unauthorized')) {
    return 'Bu işlem için yetkiniz yok.'
  }
  if (message.includes('results cannot publish before exam ends') || message.includes('sınav bitmeden')) {
    return 'Sonuçlar sınav bitmeden yayınlanamaz.'
  }
  if (message.includes('permission denied')) {
    return 'Bu işlem için veritabanı izni yok. Lütfen yöneticiye bildirin.'
  }
  if (message.includes('exactly 5 options')) {
    return 'HMGSlab soruları için beş seçenek zorunludur.'
  }
  if (message.includes('exactly one correct')) {
    return 'Tam olarak bir doğru cevap seçilmelidir.'
  }
  if (message.includes('question not found')) {
    return 'Soru bulunamadı.'
  }
  if (message.includes('outside the standard catalogue')) {
    return 'Seçilen ders standart ders kapsamında değil. Soru yalnızca standart derslerden birine bağlanabilir.'
  }
  if (message.includes('does not belong to the selected subject')) {
    return 'Seçilen konu bu derse ait değil.'
  }
  if (message.includes('subject catalogue')) {
    return 'Ders kataloğu sabittir; ders eklenemez, silinemez veya yeniden adlandırılamaz.'
  }
  if (message.includes('standard subjects cannot be deactivated')) {
    return 'Standart dersler pasifleştirilemez.'
  }
  if (
    message.includes('yayımlanamaz') ||
    message.includes('silinemez') ||
    message.includes('değiştirilemez') ||
    message.includes('bir soru bulunamadı') ||
    message.includes('birden fazla kez')
  ) {
    return error.message.replace(/^.*?(Yayımlanamaz|Silinemez|Başlamış|Yayındaki|Seçilen|Aynı)/, '$1')
  }
  if (message.includes('foreign key')) {
    return 'Seçilen ders veya konu geçersiz.'
  }
  if (message.includes('duplicate key') || message.includes('unique')) {
    return 'Bu kayıt zaten mevcut.'
  }
  if (message.includes('check constraint') && message.includes('difficulty')) {
    return 'Geçersiz zorluk seviyesi.'
  }

  return 'İşlem tamamlanamadı. Lütfen bilgileri kontrol edin.'
}
