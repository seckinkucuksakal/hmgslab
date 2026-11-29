// PayTR sends the browser here after the payment page. Usually that happens
// inside the checkout iFrame; some 3D Secure flows navigate the whole tab
// instead, so the page must also work on its own.
;(function () {
  var params = new URLSearchParams(window.location.search)
  var ok = params.get('durum') === 'ok'
  var order = params.get('siparis') || ''
  if (!/^[0-9a-f-]{36}$/i.test(order)) order = ''
  var inFrame = window.parent && window.parent !== window
  var title = document.getElementById('title')
  var detail = document.getElementById('detail')
  var back = document.getElementById('back')

  title.textContent = ok ? 'Ödeme alındı' : 'Ödeme tamamlanamadı'

  if (inFrame) {
    detail.textContent = ok
      ? 'Kaydın birkaç saniye içinde tamamlanacak.'
      : 'Kartından para çekilmedi. Tekrar deneyebilirsin.'
    window.parent.postMessage({ type: 'paytr-result', ok: ok }, window.location.origin)
    return
  }

  // Opened full-tab: go straight back to the exam list, which shows the same
  // confirmation window as the in-page checkout. The exam is unlocked by
  // PayTR's server notification, not by this page.
  var target = '/denemeler?odeme=' + (ok ? 'basarili' : 'hata') + (order ? '&siparis=' + order : '')
  detail.textContent = 'Yönlendiriliyorsun…'
  back.href = target
  back.hidden = false
  window.location.replace(target)
})()
