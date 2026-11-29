// PayTR sends the browser here after the payment page. Usually that happens
// inside the checkout iFrame; some 3D Secure flows navigate the whole tab
// instead, so the page must also work on its own.
;(function () {
  var ok = new URLSearchParams(window.location.search).get('durum') === 'ok'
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

  // Opened full-tab: send the user back to the exam list. The exam is unlocked
  // by PayTR's server notification, not by this page.
  var target = '/denemeler?odeme=' + (ok ? 'basarili' : 'hata')
  detail.textContent = ok
    ? 'Kaydın tamamlanıyor, denemelere yönlendiriliyorsun…'
    : 'Kartından para çekilmedi. Denemelere yönlendiriliyorsun…'
  back.href = target
  back.hidden = false
  window.setTimeout(function () {
    window.location.replace(target)
  }, 2500)
})()
