// il pulsante "Installa l'app" della pagina Notifiche usa l'evento del browser, che arriva presto
// (file separato e non script inline, per la Content-Security-Policy)
window.addEventListener('beforeinstallprompt', function (event) { event.preventDefault(); window.__installPrompt = event; });
