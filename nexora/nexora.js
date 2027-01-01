'use strict';
/* Démonstration de NEXORA sans serveur.
   Les pages reprennent les vues Razor du projet, et les règles celles de ses services
   (PanierService, ProduitService, CompteService). Les données restent dans le navigateur. */

/* ---------- Données fictives ---------- */
const CATEGORIES = [
  { Id: 1, Nom: 'Informatique', ImageUrl: Images('portable', 0) },
  { Id: 2, Nom: 'Audio', ImageUrl: Images('casque', 1) },
  { Id: 3, Nom: 'Maison', ImageUrl: Images('lampe', 3) },
  { Id: 4, Nom: 'Sport et voyage', ImageUrl: Images('sac', 2) },
];
const p = (Id, Nom, Prix, ValeurPromotion, Stock, image, CategorieId, Description) => ({ Id, Nom, Prix, ValeurPromotion, Stock, ImageUrl: Images(image, Id), CategorieId, Description });
const DEPART = [
  p(1, 'Ordinateur portable 14 pouces', 7499, 10, 6, 'portable', 1, "Léger et rapide, avec 16 Go de mémoire et une journée d'autonomie. Pour les cours comme pour les projets."),
  p(2, 'Écran 27 pouces', 2190, 0, 9, 'ecran', 1, 'Image nette en 1440p et pied réglable en hauteur.'),
  p(3, 'Clavier mécanique', 649, 15, 14, 'clavier', 1, 'Touches silencieuses et câble détachable.'),
  p(4, 'Souris sans fil', 229, 0, 25, 'souris', 1, 'Prise en main confortable, une pile dure un an.'),
  p(5, 'Casque sans fil', 1190, 20, 8, 'casque', 2, 'Réduction du bruit et trente heures d’écoute.'),
  p(6, 'Enceinte portable', 549, 0, 12, 'enceinte', 2, 'Son clair, résistante aux éclaboussures.'),
  p(7, 'Lampe de bureau', 319, 0, 17, 'lampe', 3, 'Lumière chaude ou froide, réglable en intensité.'),
  p(8, 'Cafetière filtre', 459, 12.5, 5, 'cafe', 3, 'Douze tasses et arrêt automatique.'),
  p(9, 'Chaise de travail', 1350, 0, 0, 'chaise', 3, 'Dossier respirant et hauteur réglable.'),
  p(10, 'Sac à dos 24 litres', 389, 0, 20, 'sac', 4, 'Compartiment rembourré pour un ordinateur de 15 pouces.'),
  p(11, 'Montre connectée', 990, 25, 7, 'montre', 4, 'Suivi du sommeil et du sport, sept jours d’autonomie.'),
  p(12, 'Gourde isotherme', 149, 0, 30, 'gourde', 4, 'Garde l’eau fraîche pendant une journée entière.'),
];

/* ---------- Stockage ---------- */
const lire = (cle, defaut, ou = localStorage) => { try { return JSON.parse(ou.getItem('nexora-' + cle)) ?? defaut; } catch { return defaut; } };
const ecrire = (cle, valeur, ou = localStorage) => { try { ou.setItem('nexora-' + cle, JSON.stringify(valeur)); } catch { /* navigation privée */ } };
const stocks = lire('stocks', {});
const PRODUITS = DEPART.map((x) => ({ ...x, Stock: stocks[x.Id] ?? x.Stock }));
const comptes = () => lire('comptes', []);
const session = () => comptes().find((c) => c.Id === lire('client', null, sessionStorage)) ?? null;

/* ---------- ProduitService et PromotionPourcentage ---------- */
const trouver = (id) => PRODUITS.find((x) => x.Id === Number(id));
// Calcul en centimes, arrondi au plus proche, comme MidpointRounding.AwayFromZero.
const prixFinal = (x) => Math.round(Math.round(x.Prix * 100) * (10000 - Math.round(x.ValeurPromotion * 100)) / 10000) / 100;
const arrondir = (n) => Math.round(n * 100) / 100;
const parNom = (a, b) => a.Nom.localeCompare(b.Nom, 'fr');
function rechercher(categorie, texte, tri) {
  const liste = PRODUITS.filter((x) => (!categorie || x.CategorieId === Number(categorie)) && (!texte || x.Nom.toLowerCase().includes(texte.toLowerCase()))).sort(parNom);
  if (tri === 'prix_croissant') liste.sort((a, b) => prixFinal(a) - prixFinal(b));
  if (tri === 'prix_decroissant') liste.sort((a, b) => prixFinal(b) - prixFinal(a));
  return liste;
}

/* ---------- PanierService : session pour le visiteur, un panier par client connecté ---------- */
const clePanier = () => (session() ? ['panier-client-' + session().Id, localStorage] : ['panier', sessionStorage]);
const panier = () => { const [c, ou] = clePanier(); return lire(c, [], ou); };
const enregistrer = (articles) => { const [c, ou] = clePanier(); ecrire(c, articles, ou); };
function ajouter(id, quantite) {
  const produit = trouver(id), articles = panier(), existant = articles.find((a) => a.ProduitId === Number(id));
  if (!produit) return 'Produit introuvable.';
  if (!(quantite > 0)) return 'Quantité invalide.';
  if (quantite > produit.Stock - (existant?.Quantite ?? 0)) return 'Stock insuffisant.';
  if (existant) existant.Quantite += quantite; else articles.push({ ProduitId: produit.Id, Quantite: quantite });
  enregistrer(articles); return null;
}
function modifier(id, quantite) {
  const produit = trouver(id), articles = panier(), article = articles.find((a) => a.ProduitId === Number(id));
  if (!produit) return 'Produit introuvable.';
  if (!(quantite > 0)) return 'Quantité invalide.';
  if (quantite > produit.Stock) return 'Stock insuffisant.';
  if (!article) return 'Article introuvable dans le panier.';
  article.Quantite = quantite; enregistrer(articles); return null;
}
// À la connexion, le panier du visiteur rejoint celui du client, sans dépasser le stock.
function fusionner(client) {
  const visiteur = lire('panier', [], sessionStorage), cle = 'panier-client-' + client.Id, articles = lire(cle, []);
  for (const a of visiteur) {
    const produit = trouver(a.ProduitId); if (!produit || produit.Stock <= 0) continue;
    let e = articles.find((x) => x.ProduitId === a.ProduitId); if (!e) { e = { ProduitId: a.ProduitId, Quantite: 0 }; articles.push(e); }
    e.Quantite = Math.min(e.Quantite + a.Quantite, produit.Stock);
  }
  ecrire(cle, articles); sessionStorage.removeItem('nexora-panier');
}

/* ---------- CompteService ---------- */
const normaliser = (email) => email.trim().toLowerCase();
const hacher = async (sel, mot) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sel + mot)))].map((o) => o.toString(16).padStart(2, '0')).join('');
const ouvrirSession = (client) => { fusionner(client); ecrire('client', client.Id, sessionStorage); };

/* ---------- Vues ---------- */
const h = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dh = (n) => n.toFixed(2) + ' DH';
let messages = {}, saisie = {};
const erreur = (nom) => `<span class="erreur">${h(saisie.erreurs?.[nom])}</span>`;

const remise = (x) => x.ValeurPromotion > 0 ? `<span class="remise"><del>${dh(x.Prix)}</del><span class="taux-remise">-${x.ValeurPromotion} %</span></span>` : '';
const prix = (x) => `${remise(x)}<span class="prix-final">${dh(prixFinal(x))}</span>`;
const carte = (x) => `<div class="carte">
  <a href="/Utilisateur/Details?id=${x.Id}" tabindex="-1" aria-hidden="true"><img src="${x.ImageUrl}" alt=""></a>
  <a href="/Utilisateur/Details?id=${x.Id}" class="carte-nom">${h(x.Nom)}</a>
  ${x.Stock > 0 ? '<p class="en-stock">En stock</p>' : '<p class="epuise">Épuisé</p>'}
  <div class="carte-achat"><p class="prix">${prix(x)}</p><a href="/Utilisateur/Details?id=${x.Id}" aria-label="Voir le produit, ${h(x.Nom)}">Voir le produit</a></div>
  ${x.Stock > 0 ? `<form data-action="ajouter"><input type="hidden" name="produitId" value="${x.Id}"><input type="hidden" name="quantite" value="1"><button type="submit" class="bouton" aria-label="Ajouter au panier, ${h(x.Nom)}">Ajouter au panier</button></form>` : '<button type="button" class="bouton" disabled>Indisponible</button>'}
</div>`;
const grille = (liste) => `<div class="grille">${liste.map(carte).join('')}</div>`;

const vues = {
  '/Utilisateur/Index': () => {
    const promos = PRODUITS.filter((x) => x.ValeurPromotion > 0).sort((a, b) => b.ValeurPromotion - a.ValeurPromotion || b.Id - a.Id);
    return ['Accueil', `<h2 class="titre-bloc">Nos catégories</h2>
      <div class="grille-categories">${CATEGORIES.map((c) => `<a href="/Utilisateur/Catalogue?CategorieId=${c.Id}" class="carte-categorie"><div class="carte-categorie-image"><img src="${c.ImageUrl}" alt=""></div><span class="carte-categorie-nom">${h(c.Nom)} <span class="fleche">→</span></span></a>`).join('')}</div>
      <section aria-labelledby="promotions"><div class="titre-section"><h2 id="promotions">Nos promotions</h2></div>${grille(promos)}</section>
      <section aria-labelledby="populaires"><div class="titre-section"><h2 id="populaires">Nos produits populaires</h2><a href="/Utilisateur/Catalogue">Voir tout →</a></div>${grille(PRODUITS)}</section>`];
  },
  '/Utilisateur/Catalogue': (q) => {
    const c = q.get('CategorieId') ?? '', r = q.get('Recherche') ?? '', t = q.get('Tri') ?? '', liste = rechercher(c, r, t);
    const titre = r ? 'Résultats pour : ' + r : CATEGORIES.find((x) => x.Id === Number(c))?.Nom ?? 'Tous les produits';
    const option = (v, n) => `<option value="${v}"${v === t ? ' selected' : ''}>${n}</option>`;
    return ['Catalogue', `<div class="catalogue"><section class="contenu">
      <div class="banniere"><h1>${h(titre)}</h1><p>${liste.length} produit(s)</p></div>
      <form class="barre-tri" action="/Utilisateur/Catalogue"><input type="hidden" name="CategorieId" value="${h(c)}"><input type="hidden" name="Recherche" value="${h(r)}"><label for="tri">Trier par :</label>
        <select name="Tri" id="tri">${option('nom', 'Nom')}${option('prix_croissant', 'Prix croissant')}${option('prix_decroissant', 'Prix décroissant')}</select></form>
      ${liste.length ? grille(liste) : '<p class="vide">Aucun produit trouvé.</p>'}</section></div>`];
  },
  '/Utilisateur/Details': (q) => {
    const x = trouver(q.get('id')); if (!x) return ['Produit introuvable', '<div class="vide"><h2>Produit introuvable</h2><a href="/Utilisateur/Catalogue" class="bouton">Découvrir les produits</a></div>'];
    const c = CATEGORIES.find((y) => y.Id === x.CategorieId);
    return [x.Nom, `<p class="chemin"><a href="/">Accueil</a> &gt; <a href="/Utilisateur/Catalogue?CategorieId=${c.Id}">${h(c.Nom)}</a> &gt; ${h(x.Nom)}</p>
      <div class="details"><img src="${x.ImageUrl}" alt="${h(x.Nom)}">
        <div class="details-infos"><h1>${h(x.Nom)}</h1><p class="gris">Catégorie : ${h(c.Nom)}</p><p class="grand-prix">${prix(x)}</p>
          ${x.Stock > 0 ? `<p class="en-stock">En stock (${x.Stock} disponibles)</p>` : '<p class="epuise">Épuisé</p>'}<h3>Description</h3><p>${h(x.Description)}</p></div>
        <div class="boite-achat"><p class="grand-prix">${prix(x)}</p><p>Livraison gratuite</p><p>Retours faciles sous 14 jours</p>
          ${x.Stock > 0 ? `<form data-action="ajouter"><input type="hidden" name="produitId" value="${x.Id}"><label for="quantite">Quantité</label><input type="number" id="quantite" name="quantite" min="1" max="${x.Stock}" value="1" class="champ" required><button type="submit" class="bouton">Ajouter au panier</button></form>` : '<p class="epuise">Produit indisponible</p>'}
          <a href="/Utilisateur/Catalogue" class="bouton bouton-blanc">Continuer mes achats</a></div></div>`];
  },
  '/Utilisateur/Panier': () => {
    const articles = panier(), { succes, erreur: e } = messages; let total = 0, valide = true;
    const lignes = articles.map((a) => {
      const x = trouver(a.ProduitId); if (!x || a.Quantite > x.Stock) valide = false; if (x) total += prixFinal(x) * a.Quantite;
      const quantite = !x ? '' : x.Stock > 0 ? `<form data-action="modifier"><input type="hidden" name="produitId" value="${x.Id}"><input type="number" name="quantite" min="1" max="${x.Stock}" value="${a.Quantite}" aria-label="Quantité de ${h(x.Nom)}" required> <button type="submit" class="bouton">Modifier</button></form>${a.Quantite > x.Stock ? `<p class="erreur">Stock disponible : ${x.Stock}</p>` : ''}` : '<p class="epuise">Produit épuisé</p>';
      return `<tr>${x ? `<td><img src="${x.ImageUrl}" alt="" class="miniature"></td><td>${h(x.Nom)}</td><td>${prix(x)}</td><td>${quantite}</td><td>${dh(arrondir(prixFinal(x) * a.Quantite))}</td>` : '<td colspan="5" class="erreur">Ce produit n\'est plus disponible.</td>'}
        <td><form data-action="supprimer"><input type="hidden" name="produitId" value="${a.ProduitId}"><button type="submit" class="bouton bouton-rouge" aria-label="Supprimer ${h(x?.Nom)}">Supprimer</button></form></td></tr>`;
    }).join('');
    return ['Mon panier', `<h1 class="titre-bloc">Mon panier</h1>
      ${succes ? `<div class="confirmation" role="status"><h2>${h(succes)}</h2><p>Paiement à la livraison.</p><a href="/Utilisateur/Commandes" class="bouton">Voir mes commandes</a></div>` : ''}
      ${e ? `<p class="erreur" role="alert">${h(e)}</p>` : ''}
      ${!articles.length ? `<div class="vide">${succes ? '' : '<h2>Votre panier est vide</h2>'}<a href="/Utilisateur/Catalogue" class="bouton">Découvrir les produits</a></div>` : `
      <div style="overflow-x:auto"><table class="tableau"><tr><th>Image</th><th>Produit</th><th>Prix</th><th>Quantité</th><th>Sous-total</th><th>Action</th></tr>${lignes}</table></div>
      <div class="panneau">${valide ? `<h2>Total du panier</h2><p class="grand-prix">${dh(arrondir(total))}</p>` : '<p class="erreur">Veuillez modifier les quantités ou supprimer les produits indisponibles.</p>'}
        <div class="actions"><a href="/Utilisateur/Catalogue" class="bouton bouton-blanc">Continuer mes achats</a><form data-action="vider"><button type="submit" class="bouton bouton-rouge">Vider le panier</button></form>${valide ? '<a href="/Utilisateur/Validation" class="bouton">Commander</a>' : ''}</div></div>`}`];
  },
  '/Utilisateur/Validation': () => {
    const client = session(), lignes = preparerLignes(), connu = !!client.Adresse, v = saisie.valeurs ?? client;
    const champ = (nom, lib, type) => `<div class="groupe"><label for="${nom}">${lib}</label>${type === 'zone' ? `<textarea id="${nom}" name="${nom}" class="champ" rows="3">${h(v[nom])}</textarea>` : `<input id="${nom}" name="${nom}" type="${type}" class="champ" value="${h(v[nom])}">`}${erreur(nom)}</div>`;
    return ['Validation de commande', `<div class="entete-page"><a href="/Utilisateur/Panier">← Retour au panier</a><h1>Validation de commande</h1><p class="gris">${connu ? 'Vos coordonnées sont déjà renseignées. Vérifiez la livraison puis confirmez votre commande.' : 'Renseignez vos coordonnées de livraison.'}</p></div>
      <form class="panneau validation" data-action="commander" novalidate><div class="colonnes"><section class="colonne-gauche"><h2>Livraison</h2><p><strong>${h(client.Prenom)} ${h(client.Nom)}</strong></p><p>${h(client.Email)}</p>
        ${connu ? `<p>${h(client.Adresse)}, ${h(client.Ville)}</p><p>${h(client.Telephone)}</p>` : ''}
        <details${connu && !saisie.erreurs ? '' : ' open'}><summary style="cursor:pointer; margin-bottom:16px; color:var(--bleu-petrole)">${connu ? 'Modifier mes coordonnées de livraison' : 'Coordonnées de livraison'}</summary>${champ('Telephone', 'Téléphone', 'tel')}${champ('Adresse', 'Adresse', 'zone')}${champ('Ville', 'Ville', 'text')}</details></section>
        <section class="colonne-droite recapitulatif"><h2>Votre commande</h2>${lignes.map((l) => ligneAchat(l)).join('')}<h3>Total à payer à la livraison</h3><p class="grand-prix">${dh(totalLignes(lignes))}</p></section></div>
        <div class="actions"><a href="/Utilisateur/Panier" class="bouton bouton-blanc">Annuler</a><button type="submit" class="bouton">Confirmer la commande</button></div></form>`];
  },
  '/Utilisateur/Commandes': () => {
    const liste = lire('commandes', []).filter((c) => c.ClientId === session().Id).reverse();
    return ['Mes commandes', `<div class="mes-commandes"><div class="entete-page"><a href="/Utilisateur/Catalogue">← Retour au catalogue</a><h1>Mes commandes</h1><p class="gris">Historique des commandes associées à votre fiche client.</p></div>
      ${liste.length ? liste.map((c) => `<article class="panneau achat"><header><h2>Commande n° ${c.Id}</h2><time datetime="${c.Date}">${new Date(c.Date).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(' ', ' à ')}</time></header>${c.Lignes.map((l) => ligneAchat(l)).join('')}<footer><span>Paiement à la livraison</span><strong>Total ${dh(totalLignes(c.Lignes))}</strong></footer></article>`).join('') : '<div class="vide"><h2>Aucune commande à afficher</h2><p>Après validation, vos commandes apparaîtront ici.</p><a href="/Utilisateur/Catalogue" class="bouton">Découvrir les produits</a></div>'}</div>`];
  },
  '/Compte/Connexion': (q) => {
    const retour = q.get('ReturnUrl') ?? '', suite = retour ? '?ReturnUrl=' + encodeURIComponent(retour) : '', general = saisie.erreur ? `<div class="erreur" role="alert">${h(saisie.erreur)}</div>` : '';
    if (saisie.email) return ["S'identifier", `<section class="panneau boite-compte"><h1>S'identifier</h1>${general}<p>${h(saisie.email)} <a href="/Compte/Connexion${suite}">Modifier</a></p><form data-action="motdepasse" novalidate><div class="groupe"><label for="MotDePasse">Mot de passe</label><input id="MotDePasse" name="MotDePasse" type="password" class="champ" autocomplete="current-password" autofocus>${erreur('MotDePasse')}</div><button type="submit" class="bouton">S'identifier</button></form></section>`];
    return ["S'identifier", `<section class="panneau boite-compte"><h1>S'identifier</h1>${general}<form data-action="email" novalidate><div class="groupe"><label for="Email">Adresse e-mail</label><input id="Email" name="Email" type="email" class="champ" autocomplete="username" value="${h(saisie.valeurs?.Email)}" autofocus>${erreur('Email')}</div><button type="submit" class="bouton">Continuer</button></form></section>
      <p class="separateur"><span>Nouveau chez NEXORA ?</span></p><a href="/Compte/Inscription${suite}" class="bouton bouton-blanc bouton-large">Créer votre compte NEXORA</a>`];
  },
  '/Compte/Inscription': (q) => {
    const retour = q.get('ReturnUrl') ?? '', suite = retour ? '?ReturnUrl=' + encodeURIComponent(retour) : '';
    const champ = (nom, lib, type, auto, indice = '') => `<div class="groupe"><label for="${nom}">${lib}</label><input id="${nom}" name="${nom}" type="${type}" class="champ" autocomplete="${auto}" placeholder="${indice}" value="${type === 'password' ? '' : h(saisie.valeurs?.[nom])}">${erreur(nom)}</div>`;
    return ['Créer un compte', `<section class="panneau boite-compte"><h1>Créer un compte</h1>${saisie.erreur ? `<div class="erreur" role="alert">${h(saisie.erreur)}</div>` : ''}<form data-action="inscrire" novalidate>${champ('Prenom', 'Prénom', 'text', 'given-name')}${champ('Nom', 'Nom', 'text', 'family-name')}${champ('Email', 'Adresse e-mail', 'email', 'username')}${champ('MotDePasse', 'Mot de passe', 'password', 'new-password', 'Au moins 8 caractères')}${champ('Confirmation', 'Confirmer le mot de passe', 'password', 'new-password')}<button type="submit" class="bouton">Créer votre compte</button></form>
      <p class="deja-client">Vous avez déjà un compte ? <a href="/Compte/Connexion${suite}">Identifiez-vous</a></p></section>`];
  },
};
const preparerLignes = () => panier().sort((a, b) => a.ProduitId - b.ProduitId).map((a) => ({ ProduitId: a.ProduitId, Quantite: a.Quantite, PrixUnitaire: prixFinal(trouver(a.ProduitId)) }));
const totalLignes = (lignes) => arrondir(lignes.reduce((s, l) => s + l.PrixUnitaire * l.Quantite, 0));
const ligneAchat = (l) => { const x = trouver(l.ProduitId); return `<div class="ligne-achat"><img class="miniature" src="${x.ImageUrl}" alt=""><div class="designation"><strong>${h(x.Nom)}</strong><p class="gris">${l.Quantite} × ${dh(l.PrixUnitaire)}</p></div><strong>${dh(arrondir(l.PrixUnitaire * l.Quantite))}</strong></div>`; };

/* ---------- Mise en page (_Layout et _LayoutCompte) ---------- */
function cadre(contenu, compte) {
  if (compte) return `<main class="page-compte"><a href="/" class="logo logo-compte">NEXORA<span>.</span></a>${contenu}</main>`;
  const client = session(), nb = panier().reduce((s, a) => s + a.Quantite, 0);
  return `<header class="entete"><a href="/" class="logo">NEXORA<span>.</span></a><div class="bloc-entete"><strong>Maroc</strong></div>
    <form action="/Utilisateur/Catalogue" class="recherche" role="search"><select name="CategorieId" class="recherche-categorie" aria-label="Catégorie"><option value="">Toutes nos catégories</option>${CATEGORIES.map((c) => `<option value="${c.Id}">${h(c.Nom)}</option>`).join('')}</select><input type="text" name="Recherche" placeholder="Rechercher sur NEXORA" aria-label="Rechercher sur NEXORA"><button type="submit">Rechercher</button></form>
    <span class="bloc-entete langue">FR</span>
    ${client ? `<span class="bloc-entete"><small>Bonjour,</small><strong>${h(client.Prenom)}</strong></span><form data-action="deconnecter"><button type="submit" class="bloc-entete bouton-entete"><strong>Se déconnecter</strong></button></form>` : `<a href="/Compte/Connexion?ReturnUrl=${encodeURIComponent(adresse())}" class="bloc-entete"><small>Bonjour,</small><strong>Identifiez-vous</strong></a>`}
    <a href="/Utilisateur/Commandes" class="bloc-entete"><strong>Mes commandes</strong></a><a href="/Utilisateur/Panier" class="bloc-entete panier"><strong>Panier</strong><span class="compteur">${nb}</span></a></header>
    <nav class="menu" aria-label="Catégories"><a href="/Utilisateur/Catalogue" class="menu-toutes">☰ Toutes</a>${CATEGORIES.map((c) => `<a href="/Utilisateur/Catalogue?CategorieId=${c.Id}">${h(c.Nom)}</a>`).join('')}<a href="/Utilisateur/Catalogue?Tri=prix_croissant">Petits prix</a><span class="menu-message">Livraison offerte dès 500 DH</span></nav>
    <main class="page">${contenu}</main><footer class="pied">NEXORA</footer>`;
}

/* ---------- Navigation : l'adresse du site suit le signe # ---------- */
const adresse = () => location.hash.slice(1) || '/';
const local = (url) => (url && url.startsWith('/') && !url.startsWith('//') ? url : '/');
function aller(url) { if (adresse() === url) afficher(); else location.hash = url; }
function afficher() {
  let [chemin, requete = ''] = adresse().split('?'); if (chemin === '/' || !vues[chemin]) chemin = '/Utilisateur/Index';
  if (['/Utilisateur/Commandes', '/Utilisateur/Validation'].includes(chemin) && !session()) { location.replace('#/Compte/Connexion?ReturnUrl=' + encodeURIComponent(chemin)); return; }
  if (chemin === '/Utilisateur/Validation' && (!panier().length || panier().some((a) => !trouver(a.ProduitId) || a.Quantite > trouver(a.ProduitId).Stock))) { if (panier().length) messages.erreur = 'Produit indisponible ou stock insuffisant.'; location.replace('#/Utilisateur/Panier'); return; }
  const [titre, contenu] = vues[chemin](new URLSearchParams(requete));
  document.title = titre + ' - NEXORA';
  document.getElementById('app').innerHTML = cadre(contenu, chemin.startsWith('/Compte/'));
  document.querySelector('[autofocus]')?.focus();
  messages = {};
}
addEventListener('hashchange', () => { saisie = {}; afficher(); scrollTo(0, 0); });
document.addEventListener('click', (e) => { const a = e.target.closest('#app a[href^="/"]'); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); saisie = {}; aller(a.getAttribute('href')); } });
document.addEventListener('change', (e) => { if (e.target.name === 'Tri') e.target.form.requestSubmit(); });

/* ---------- Actions des formulaires ---------- */
const actions = {
  ajouter: (f) => { messages.erreur = ajouter(f.produitId, Number(f.quantite)); aller('/Utilisateur/Panier'); },
  modifier: (f) => { messages.erreur = modifier(f.produitId, Number(f.quantite)); aller('/Utilisateur/Panier'); },
  supprimer: (f) => { enregistrer(panier().filter((a) => a.ProduitId !== Number(f.produitId))); aller('/Utilisateur/Panier'); },
  vider: () => { enregistrer([]); aller('/Utilisateur/Panier'); },
  deconnecter: () => { sessionStorage.removeItem('nexora-client'); sessionStorage.removeItem('nexora-panier'); aller('/'); },
  email: (f) => {
    const erreurs = !f.Email.trim() ? { Email: 'Saisissez votre email.' } : !/^[^@\s]+@[^@\s]+$/.test(f.Email.trim()) ? { Email: 'Email non valide.' } : null;
    const existe = comptes().some((c) => c.EmailCompte === normaliser(f.Email));
    saisie = erreurs ? { erreurs, valeurs: f } : existe ? { email: f.Email.trim() } : { erreur: 'Aucun compte ne correspond à cet email.', valeurs: f }; afficher();
  },
  motdepasse: async (f) => {
    const c = comptes().find((x) => x.EmailCompte === normaliser(saisie.email));
    if (!f.MotDePasse) { saisie = { email: saisie.email, erreurs: { MotDePasse: 'Saisissez votre mot de passe.' } }; return afficher(); }
    if (await hacher(c.Sel, f.MotDePasse) !== c.MotDePasseHash) { saisie = { email: saisie.email, erreur: 'Votre mot de passe est incorrect.' }; return afficher(); }
    const retour = local(new URLSearchParams(adresse().split('?')[1]).get('ReturnUrl')); ouvrirSession(c); saisie = {}; aller(retour);
  },
  inscrire: async (f) => {
    const e = {}; const obligatoire = { Prenom: 'Le prénom est obligatoire.', Nom: 'Le nom est obligatoire.', Email: "L'email est obligatoire.", MotDePasse: 'Le mot de passe est obligatoire.', Confirmation: 'Confirmez le mot de passe.' };
    for (const [nom, message] of Object.entries(obligatoire)) if (!f[nom].trim()) e[nom] = message;
    for (const nom of ['Prenom', 'Nom']) if (f[nom].length > 50) e[nom] = '50 caractères maximum.';
    if (!e.Email && !/^[^@\s]+@[^@\s]+$/.test(f.Email.trim())) e.Email = 'Email non valide.';
    if (!e.MotDePasse && (f.MotDePasse.length < 8 || f.MotDePasse.length > 100)) e.MotDePasse = 'Entre 8 et 100 caractères.';
    if (!e.Confirmation && f.Confirmation !== f.MotDePasse) e.Confirmation = 'Les mots de passe sont différents.';
    if (Object.keys(e).length) { saisie = { erreurs: e, valeurs: f }; return afficher(); }
    if (comptes().some((c) => c.EmailCompte === normaliser(f.Email))) { saisie = { erreur: 'Un compte existe déjà avec cet email.', valeurs: f }; return afficher(); }
    const Sel = crypto.randomUUID(), c = { Id: comptes().length + 1, EmailCompte: normaliser(f.Email), Sel, MotDePasseHash: await hacher(Sel, f.MotDePasse), Prenom: f.Prenom.trim(), Nom: f.Nom.trim(), Email: f.Email.trim(), Telephone: '', Adresse: '', Ville: '' };
    ecrire('comptes', [...comptes(), c]); const retour = local(new URLSearchParams(adresse().split('?')[1]).get('ReturnUrl')); ouvrirSession(c); saisie = {}; aller(retour);
  },
  commander: (f) => {
    const e = {}; if (!f.Telephone.trim()) e.Telephone = 'Le téléphone est obligatoire.'; else if (!/^[+()\d\s.-]{6,20}$/.test(f.Telephone.trim())) e.Telephone = 'Téléphone non valide.';
    if (!f.Adresse.trim()) e.Adresse = "L'adresse est obligatoire."; if (!f.Ville.trim()) e.Ville = 'La ville est obligatoire.';
    if (Object.keys(e).length) { saisie = { erreurs: e, valeurs: f }; return afficher(); }
    const client = session(), lignes = preparerLignes(), commandes = lire('commandes', []), Id = commandes.length + 1;
    ecrire('comptes', comptes().map((c) => (c.Id === client.Id ? { ...c, Telephone: f.Telephone.trim(), Adresse: f.Adresse.trim(), Ville: f.Ville.trim() } : c)));
    for (const l of lignes) { trouver(l.ProduitId).Stock -= l.Quantite; stocks[l.ProduitId] = trouver(l.ProduitId).Stock; }
    ecrire('stocks', stocks); ecrire('commandes', [...commandes, { Id, ClientId: client.Id, Date: new Date().toISOString(), Lignes: lignes }]);
    enregistrer([]); saisie = {}; messages.succes = `Votre commande n° ${Id} a été enregistrée avec succès.`; aller('/Utilisateur/Panier');
  },
};
document.addEventListener('submit', (e) => {
  const f = e.target, champs = Object.fromEntries(new FormData(f)); e.preventDefault();
  if (f.dataset.action) return actions[f.dataset.action](champs);
  aller(f.getAttribute('action') + '?' + new URLSearchParams(Object.entries(champs).filter(([, v]) => v)));
});
document.querySelector('#demo button').addEventListener('click', () => { document.getElementById('demo').remove(); });
afficher();
