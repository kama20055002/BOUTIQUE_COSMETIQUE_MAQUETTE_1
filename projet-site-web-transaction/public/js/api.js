// Appels à l'API du serveur. Les erreurs sont renvoyées avec le message du serveur.
(function () {
  async function appel(methode, url, corps, options = {}) {
    const init = { method: methode, headers: {}, credentials: 'same-origin' };
    if (corps !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(corps);
    }
    let reponse;
    try {
      reponse = await fetch(url, init);
    } catch (e) {
      throw new Error('Connexion au serveur impossible. Vérifiez votre connexion et réessayez.');
    }
    let donnees = null;
    try { donnees = await reponse.json(); } catch (_) { /* réponse vide */ }
    if (!reponse.ok) {
      if (reponse.status === 401 && !options.silencieux && !url.startsWith('/api/auth/')) {
        location.href = '/pages/connexion.html?retour=' + encodeURIComponent(location.pathname + location.search);
      }
      const erreur = new Error((donnees && donnees.erreur) || 'Une erreur est survenue.');
      erreur.statut = reponse.status;
      throw erreur;
    }
    return donnees;
  }
  window.API = {
    get: (url, o) => appel('GET', url, undefined, o),
    post: (url, corps, o) => appel('POST', url, corps === undefined ? {} : corps, o),
    put: (url, corps, o) => appel('PUT', url, corps, o),
    patch: (url, corps, o) => appel('PATCH', url, corps, o),
    del: (url, o) => appel('DELETE', url, undefined, o)
  };
})();
