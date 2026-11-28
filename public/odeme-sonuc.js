// Runs inside the PayTR iFrame after the payment page redirects here.
;(function () {
  var ok = new URLSearchParams(window.location.search).get('durum') === 'ok'
  document.getElementById('title').textContent = ok ? 'Ödeme alındı' : 'Ödeme tamamlanamadı'
  document.getElementById('detail').textContent = ok
    ? 'Kaydın birkaç saniye içinde tamamlanacak.'
    : 'Kartından para çekilmedi. Tekrar deneyebilirsin.'
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'paytr-result', ok: ok }, window.location.origin)
  }
})()
