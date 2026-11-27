// Pages de connexion et de création de compte.
(async function () {
  const u = await UI.init();
  if (u) { location.replace(UI.accueil(u.role)); return; }

  const formulaire = document.getElementById('formulaire');
  const message = document.getElementById('message');
  const inscription = !!document.getElementById('prenom');

  function destination(role) {
    const retour = UI.param('retour');
    // On n'accepte que les chemins internes du site.
    if (retour && retour.startsWith('/') && !retour.startsWith('//')) return retour;
    return UI.accueil(role);
  }

  formulaire.addEventListener('submit', async (e) => {
    e.preventDefault();
    message.innerHTML = '';
    const donnees = { courriel: document.getElementById('courriel').value.trim(), mot_de_passe: document.getElementById('mot-de-passe').value };
    if (inscription) {
      donnees.prenom = document.getElementById('prenom').value.trim();
      donnees.nom = document.getElementById('nom').value.trim();
    }
    await UI.enCours(formulaire.querySelector('button[type=submit]'), async () => {
      try {
        const r = await API.post(inscription ? '/api/auth/inscription' : '/api/auth/connexion', donnees, { silencieux: true });
        location.href = destination(r.utilisateur.role);
      } catch (err) {
        message.innerHTML = `<div class="alerte erreur">${UI.esc(err.message)}</div>`;
      }
    });
  });
})();
