import flatpickr from "flatpickr";
import "flatpickr/dist/flatpickr.min.css";
import { French } from "flatpickr/dist/l10n/fr.js";


const $ = id => document.getElementById(id);




// ---- Formatage du Nominal (espaces de milliers) --------------------------
const fmtMontant = v => {
    const n = String(v ?? '').replace(/\D/g, '');
    return n ? Number(n).toLocaleString('fr-FR') : '';
};
const nombreBrut = v => String(v ?? '').replace(/\D/g, '');

const num = v => {
    if (v === null || v === undefined || v === '') return null;
    const n = parseFloat(String(v).replace(',', '.'));
    return Number.isNaN(n) ? null : n;
};

// ---- Résoudre pour : un seul des 4 champs ci-dessous est l'inconnue ------
const CHAMP_DOM = {
    coupon: 'pr-coupon',
    barriere_remboursement: 'pr-barriere-remboursement',
    barriere_protection: 'pr-barriere-protection',
    upfront: 'pr-upfront',
};

const CHAMP_ID_REQUETE = {
    gs: 'Goldman Sachs',
    bnp: 'BNP',
    santander: 'Santander',
    citi: 'Citi',
    bbva: 'BBVA'
};

const CHAMP_LABEL = {
    coupon: 'Coupon',
    barriere_remboursement: 'Barrière de remboursement anticipé',
    barriere_protection: 'Barrière de protection',
    upfront: 'Upfront',
};

const instances = [];


document.addEventListener('DOMContentLoaded', () => {

    // 1. Affichage conditionnel : Type de produit = Autre
    document.querySelectorAll('input[name="pr-type"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const selectedRadio = document.querySelector('input[name="pr-type"]:checked');
            const valeur = selectedRadio ? selectedRadio.value : '';

            // 1. Gestion de la zone "Autre"
            const zoneAutre = $('pr-zone-type-autre');
            if (zoneAutre) {
                zoneAutre.classList.toggle('visible', valeur === 'Autre');
            }

            // 2. Gestion de la ligne "Barrière de coupon" pour "Phoenix mémoire"
            const inputBarriere = $('pr-barriere-coupon');
            if (inputBarriere) {
                // Trouve le conteneur parent `.pr-ligne` de cet input
                const ligneBarriere = inputBarriere.closest('.pr-ligne');
                if (ligneBarriere) {
                    if (valeur !== 'Athéna') {
                        // Utilise 'flex' (ou 'block' selon ton CSS) pour afficher la ligne
                        ligneBarriere.style.display = 'flex';
                        inputBarriere.value = 70.0;
                    } else {
                        ligneBarriere.style.display = 'none';
                    }
                }
            }
        });
    });

    // 2. Affichage conditionnel : Dégressivité / Airbag
    const chkDeg = $('pr-check-degressivite');
    if (chkDeg) {
        chkDeg.addEventListener('change', function () {
            const zoneDeg = $('pr-zone-degressivite');
            const champMoBarrRembAmb = $('pr-moindre-barriere-rembamb');
            if (zoneDeg) zoneDeg.classList.toggle('visible', this.checked);
            if (!this.checked) {
                const champDeg = $('pr-degressivite');
                if (champDeg) champDeg.value = '';
            }
            else {
                champMoBarrRembAmb.value = $('pr-barriere-coupon').value;
            }
            const zoneMoBarrRembAmb = $('pr-zone-moindre-barriere-rembamb');
            if (zoneMoBarrRembAmb) zoneMoBarrRembAmb.classList.toggle('visible', this.checked);
            if (!this.checked) {
                if (champMoBarrRembAmb) champMoBarrRembAmb.value = '';
            }
        });
    }

    const chkAir = $('pr-check-airbag');
    if (chkAir) {
        chkAir.addEventListener('change', function () {
            const zoneAir = $('pr-zone-airbag');
            if (zoneAir) zoneAir.classList.toggle('visible', this.checked);
            if (!this.checked) {
                const champAirBag = $('pr-airbag');
                if (champAirBag) champAirBag.value = '';
            }
        });
    }

    // 3. Affichage conditionnel : Upfront Running
    const chkRunning = $('pr-check-running');
    if (chkRunning) {
        chkRunning.addEventListener('change', function () {
            const zoneRunning = $('pr-zone-running');
            if (zoneRunning) zoneRunning.classList.toggle('visible', this.checked);
        });
    }

    // 4. Initialisation de Flatpickr (Format français jj-mm-aaaa)

    const optionsDate = {
        locale: French,
        altInput: true,
        altFormat: "d-m-Y",
        dateFormat: "Y-m-d",
        allowInput: true,
    };

    flatpickr("#pr-date-fixation", optionsDate);

    const fpEmission = flatpickr("#pr-date-emission", optionsDate);
    const chkEmission = $('pr-check-emission');
    const zoneEmission = $('pr-zone-emission');

    if (chkEmission && zoneEmission) {
        chkEmission.addEventListener('change', function () {
            zoneEmission.style.display = this.checked ? 'block' : 'none';
            if (this.checked) {
                fpEmission.open();      // ouvre directement le calendrier
            } else {
                fpEmission.clear();     // vide la date si on décoche
            }
        });
    }


    // 5. Formatage du Nominal
    const inputNominal = $('pr-nominal');
    if (inputNominal) {
        inputNominal.addEventListener('input', function () {
            this.value = fmtMontant(this.value);
        });
    }

    // 6. Gestion du type de strike et des dates additionnelles
    const selectStrike = $('pr-type-strike');
    const zoneSupp = $('zone-dates-supplementaires');
    const btnAjouter = $('btn-ajouter-date');
    const listeDatesSupp = $('liste-dates-supp');
    const tpl = document.getElementById("tpl-date-supp");

    if (selectStrike && zoneSupp) {
        selectStrike.addEventListener('change', function () {
            if (this.value !== 'Strike forward') {
                zoneSupp.style.display = 'flex';
            } else {
                zoneSupp.style.display = 'none';
                if (listeDatesSupp) listeDatesSupp.innerHTML = '';
            }
        });
    }

    function ajouterDate(valeur = null) {
        const ligne = tpl.content.firstElementChild.cloneNode(true);
        listeDatesSupp.appendChild(ligne);

        const input = ligne.querySelector(".input-date-supp");
        const fp = flatpickr(input, optionsDate);
        instances.push(fp);
        if (valeur) fp.setDate(valeur);   // utile pour pré-remplir en édition

        ligne.querySelector(".btn-suppr-date").addEventListener("click", () => {
            fp.destroy();                  // nettoie le calendrier et l'altInput
            instances.splice(instances.indexOf(fp), 1);
            ligne.remove();
        });
    }


    btnAjouter.addEventListener("click", () => ajouterDate());


    // 7. Boutons d'action (Pricer et Descriptif)
    const btnPricer = $('pr-btn-pricer');
    if (btnPricer) {
        btnPricer.addEventListener('click', lancerPricer);
    }

    const btnDescriptif = $('pr-btn-descriptif');
    if (btnDescriptif) {
        btnDescriptif.addEventListener('click', genererDescriptifPricer);
    }
});





// ---- Bouton « Pricer » : appel réel aux APIs  ----------------
async function lancerPricer() {
    const emetteurs = Array.from(document.querySelectorAll('input[name="pr-emetteur"]:checked')).map(cb => cb.value);

    let today = Date.now();
    today = today - today % 86400000;
    if (today > Date.parse($('pr-date-fixation').value)) {
        afficherErreurPricer("Merci d'indiquer une date correcte.");
        return;
    }

    if ($('pr-check-emission').checked && !$('pr-date-emission').value) {
        afficherErreurPricer("Merci d'indiquer la date d'émission ou de décocher la case.");
        return;
    }


    const champsVerif = {
        coupon: $('pr-coupon').value,
        barriere_remboursement: $('pr-barriere-remboursement').value,
        barriere_protection: $('pr-barriere-protection').value,
        upfront: $('pr-upfront').value,
    };
    const verifResoudre = ["coupon", "barriere_remboursement", "barriere_protection", "upfront"];
    let champAResoudre = "";
    let i = 0;
    for (const c of verifResoudre) {
        if (!champsVerif[c]) {
            i += 1;
            champAResoudre = c;
        }
    }
    if (i !== 1) {
        if (i === 0) {
            afficherErreurPricer("Merci de laisser vide le champ à résoudre (coupon, barrière de remboursement anticipé, barrière de protection de capital ou upfront).");
        }
        else {
            afficherErreurPricer("Merci de ne laisser qu'un champ à résoudre vide (parmi coupon, barrière de remboursement anticipé, barrière de protection de capital ou upfront).");
        }
        return;
    }


    if (!emetteurs.includes('Goldman Sachs') && !emetteurs.includes('BNP') && !emetteurs.includes('Santander') && !emetteurs.includes('Citi') && !emetteurs.includes('BBVA') && !emetteurs.includes('SG')) {
        afficherErreurPricer("Il faut choisir une banque. Cochez-en au moins une pour pricer.");
        return;
    }


    const type_selectionne = document.querySelector('input[name="pr-type"]:checked')?.value || '';


    const donnees = {
        champ_a_resoudre: champAResoudre,
        type_produit: (type_selectionne === 'Autre') ? (document.querySelector('#pr-type-autre')?.value || '') : type_selectionne,
        freq_remb_anticip: (document.querySelector('#pr-frequence')?.value || ''),
        type_strike: (document.querySelector('#pr-type-strike')?.value || ''),
        emetteurs: emetteurs,
        sous_jacent: $('pr-sous-jacent').value,
        maturite: $('pr-maturite').value,
        maturite_unite: document.querySelector('input[name="pr-maturite-unite"]:checked').value,
        rappel: $('pr-rappel').value,
        rappel_unite: document.querySelector('input[name="pr-rappel-unite"]:checked').value,
        date_fixation: $('pr-date-fixation').value,
        dates_fixation_supp: Array.from(document.querySelectorAll('#liste-dates-supp input.input-date-supp[type="hidden"]'))
            .map(input => input.value)
            .filter(val => val !== ""),
        check_date_emission: $('pr-check-emission').checked ? 1 : 0,
        date_emission: $('pr-check-emission').checked ? ($('pr-date-emission').value || null) : null,
        devise: $('pr-devise').value,
        nominal: nombreBrut($('pr-nominal').value),
        coupon: $('pr-coupon').disabled ? null : num($('pr-coupon').value),
        barriere_coupon: $('pr-barriere-coupon').disabled ? null : num($('pr-barriere-coupon').value),
        barriere_remboursement: $('pr-barriere-remboursement').disabled ? null : num($('pr-barriere-remboursement').value),
        barriere_protection: $('pr-barriere-protection').disabled ? null : num($('pr-barriere-protection').value),
        upfront: $('pr-upfront').disabled ? null : num($('pr-upfront').value),
        degressivite: $('pr-check-degressivite').checked ? num($('pr-degressivite').value) : null,
        moindre_barriere_rembamb: $('pr-check-degressivite').checked ? num($('pr-moindre-barriere-rembamb').value) : null,
        airbag: $('pr-check-airbag').checked ? num($('pr-airbag').value) : null,
        running_fee: $('pr-check-running').checked ? 1 : 0,
        montant_running_fee: $('pr-check-running').checked ? num($('pr-running-montant').value) : null,
        running_base: $('pr-check-running').checked ? (document.querySelector('input[name="pr-running-base"]:checked')?.value || '') : null,
    };

    const requis = ['sous_jacent', 'maturite', 'date_fixation', 'nominal'];
    for (const c of requis) {
        if (!donnees[c]) {
            afficherErreurPricer("Merci de renseigner tous les champs requis avant de pricer.");
            return;
        }
    }

    if (donnees['type_strike'] !== "Strike forward" && !donnees["dates_fixation_supp"]) {
        afficherErreurPricer(`Merci de renseigner des dates de fixation supplementaires pour ce type de strike.`);
        return;
    }


    for (const [champ, label] of Object.entries(CHAMP_LABEL)) {
        if (champ !== champAResoudre && !donnees[champ]) {
            afficherErreurPricer(`Merci de renseigner « ${label} » (ou de le choisir comme paramètre à résoudre).`);
            return;
        }
    }

    if ($('pr-check-degressivite').checked) {
        if (!donnees['degressivite']) {
            afficherErreurPricer(`Merci d'indiquer une dégressivité si la case est sélectionnée.`);
            return;
        }
        if (donnees['barriere_remboursement']) {
            if (donnees['moindre_barriere_rembamb'] && (donnees['moindre_barriere_rembamb'] > donnees['barriere_remboursement'])) {
                afficherErreurPricer(`Merci de renseigner une limite de barrière de remboursement égale ou plus petite que la barrière de remboursement anticipée.`);
                return;
            }
            if (donnees['type_produit'] !== 'Athéna') {
                if (donnees['barriere_coupon']) {
                    if (!donnees['moindre_barriere_rembamb'] || donnees['moindre_barriere_rembamb'] < donnees['barriere_coupon']) {
                        afficherErreurPricer(`Merci de renseigner une limite de barrière de remboursement égale ou plus grande que la barrière de coupon.`);
                        return;
                    }
                }
            }
            else {
                if ((donnees['barriere_protection'] && donnees['moindre_barriere_rembamb'] < donnees['barriere_protection']) || !donnees['moindre_barriere_rembamb']) {
                    afficherErreurPricer(`Merci de renseigner une limite de barrière de remboursement égale ou plus grande que la barrière de protection.`);
                    return;
                }
            }
        }
    }


    const btn = $('pr-btn-pricer');
    const btnLabel = $('pr-btn-pricer-label');
    const libelleAvant = btnLabel.textContent;
    btn.disabled = true;
    btnLabel.innerHTML = '<span class="pr-spin"></span> Calcul en cours…';

    const valeurSpan = $('valeur-a-resoudre');
    if (valeurSpan) {
        valeurSpan.textContent = donnees['champ_a_resoudre'];
    }

    $('pr-resultat-descriptif').classList.remove('visible');
    $('pr-resultat-erreur').innerHTML = '';
    $('pr-resultat-valeur').innerHTML = '';
    //$('pr-resultat-id-table').innerHTML = '';
    $('pr-resultat-body').innerHTML = '';
    $('pr-resultat-table').style.display = 'table';
    $('pr-resultat-pricer').classList.add('visible');
    $('pr-resultat-pricer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });


    const promessesEmetteurs = emetteurs.map(async (emetteur) => {

        try {
            const reponse_jour = await fetch(window.DJANGO_URLS.jourOeuvre, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': window.CSRF_TOKEN,
                },
                body: JSON.stringify(donnees),
            });
            const data_jour = await reponse_jour.json();
            if (!reponse_jour.ok || !data_jour.ok) {
                afficherErreurPricer(`${data_jour.erreur || `Erreur (code ${reponse_jour.status}).`}`);
                return;
            }
        } catch (e) {
            afficherErreurPricer(`Impossible de contacter le serveur.`);
            return;
        }

        // On isole les données pour cet émetteur spécifique
        const donneesEmetteur = { ...donnees, emetteurs: [emetteur] };
        creerLigneEmetteur(emetteur);

        try {
            // 1. Première requête (requeteDevis) pour cet émetteur
            const reponse = await fetch(window.DJANGO_URLS.requeteDevis, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': window.CSRF_TOKEN,
                },
                body: JSON.stringify(donneesEmetteur),
            });
            const data = await reponse.json();

            if (!reponse.ok || !data.ok) {
                //afficherErreurPricer(`[${emetteur}] ${data.erreur || `Erreur (code ${reponse.status}).`}`);
                afficherErreurLigne(emetteur, data.erreur || `Erreur (code ${reponse.status}).`);
                return;
            }

            // Affichage immédiat de l'ID pour cet émetteur
            afficherIdDevis(emetteur, data);

            // 2. Deuxième requête (pricerDevis) immédiate pour cet émetteur
            const reponse_2 = await fetch(window.DJANGO_URLS.pricerDevis, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': window.CSRF_TOKEN,
                },
                body: JSON.stringify(data),
            });
            const data_2 = await reponse_2.json();

            if (!reponse_2.ok || !data_2.ok) {
                //afficherErreurPricer(`[${emetteur}] ${data_2.erreur || `Erreur (code ${reponse_2.status}).`}`);
                afficherErreurLigne(emetteur, data_2.erreur || `Erreur (code ${reponse_2.status}).`);
                if (emetteur === "bnp") {
                    let idSolving = data_2.solving_id;
                    console.log(idSolving);
                    majCellule(emetteur, 'id_solving', idSolving);
                }
            } else {
                // Affichage immédiat du résultat calculé pour cet émetteur
                afficherResultatPricer(emetteur, data_2, data_2.champ_resolu);
            }

        } catch (e) {
            //afficherErreurPricer(`[${emetteur}] Impossible de contacter le serveur.`);
            afficherErreurLigne(emetteur, "Impossible de contacter le serveur.");
        }
    });

    // On attend que l'ensemble des flux de tous les émetteurs soient terminés pour réactiver le bouton
    await Promise.all(promessesEmetteurs);

    btn.disabled = false;
    btnLabel.textContent = libelleAvant;

}

function afficherErreurPricer(message) {
    $('pr-resultat-descriptif').classList.remove('visible');
    $('pr-resultat-valeur').innerHTML = '';
    $('pr-resultat-table').innerHTML = '';
    $('pr-resultat-erreur').innerHTML = `<div class="pr-erreur"><i class="ti ti-alert-triangle"></i> ${message}</div>`;
    $('pr-resultat-pricer').classList.add('visible');
}

const mapping_banques = {
    "gs": "Goldman Sachs",
    "bnp": "BNP",
    "santander": "Santander",
    "citi": "Citi",
    "bbva": "BBVA",
    "sg": "SG"
};

const mapping_pages = {
    "gs": "https://marquee.gs.com/s/structured-products/discovery/",
    "bnp": "https://pagedebnp.com/v1/contracts/",
    "santander": "https://pagedesantander.com/v1/contracts/",
    "citi": "https://pagedeciti.com/markets/v1.0/",
    "BBVA": "https://pagedebbva.com/markets/v1.0/",
    "sg": "https://sp.sgmarkets.com/#/quote/"
}

const ATTENTE = '<span class="text-muted">…</span>';

// Crée la ligne de l'émetteur (appelée AVANT les requêtes)
function creerLigneEmetteur(emetteur) {
    const body = $('pr-resultat-body');
    const tr = document.createElement('tr');
    tr.id = `pr-ligne-${emetteur.replace(/\s+/g, '_')}`;
    tr.innerHTML = `
        <td>${mapping_banques[emetteur] ?? emetteur}</td>
        <td data-col="resultat">${ATTENTE}</td>
        <td data-col="id">${ATTENTE}</td>
        <td data-col="id_solving">${ATTENTE}</td>`;
    body.appendChild(tr);
}

// Met à jour une cellule d'une ligne
function majCellule(emetteur, col, contenu, estHtml = false) {
    const cellule = document.querySelector(`#pr-ligne-${emetteur.replace(/\s+/g, '_')} [data-col="${col}"]`);
    if (!cellule) return;
    if (estHtml) cellule.innerHTML = contenu;
    else cellule.textContent = contenu;
}

function afficherIdDevis(emetteur, data) {
    //console.log('emetteur:', emetteur, 'req_id:', data.req_id);
    const [cle, valeur] = Object.entries(data.req_id)[0];
    const urlDevis = mapping_pages[cle] + valeur;

    const lien = document.createElement('a');
    lien.href = urlDevis;
    lien.target = '_blank';
    lien.rel = 'noopener';
    lien.textContent = valeur;

    const cellule = document.querySelector(`#pr-ligne-${emetteur.replace(/\s+/g, '_')} [data-col="id"]`);
    cellule.replaceChildren(lien);

    //majCellule(emetteur, 'texte', data.texte ?? '');
}

function afficherResultatPricer(emetteur, data, resolu) {
    const [cle, valeur] = Object.entries(data.valeur)[0];
    const nombreVal = parseFloat(String(valeur).replace('%', '').trim());

    let valeurAffichee;
    if (isNaN(nombreVal)) {
        valeurAffichee = "Erreur dans la demande.";
    } else if (resolu === "upfront") {
        valeurAffichee = (100 - nombreVal).toFixed(2) + "%";
    } else {
        valeurAffichee = nombreVal.toFixed(2) + "%";
    }
    if (cle === "bnp") {
        const lienDevis = document.querySelector(`#pr-ligne-${emetteur} [data-col="id"] a`);
        const urlSolving = `${lienDevis.href}/solvings/${data.id_solving}`;

        const lien = document.createElement('a');
        lien.href = urlSolving;
        lien.target = '_blank';
        lien.rel = 'noopener';
        lien.textContent = data.id_solving;

        document.querySelector(`#pr-ligne-${emetteur} [data-col="id_solving"]`)
            .replaceChildren(lien);
    }
    majCellule(emetteur, 'resultat', valeurAffichee);
}

function afficherErreurLigne(emetteur, message) {
    majCellule(emetteur, 'resultat', message);
}

/*
function afficherIdDevis(data) {
    const table = $('pr-resultat-id-table');
    const lignes = Object.entries(data.req_id).map(([cle, valeur]) => {
        let url_devis = mapping_pages[cle] + valeur;
        return `<tr>
            <td>${mapping_banques[cle]}</td>
            <td><a href="${url_devis}" target="_blank" rel="noopener">${valeur}</a></td>
            </td>
        </tr>`
    }).join('');
    table.innerHTML += lignes;
}

function afficherResultatPricer(data, resolu) {
    const table = $('pr-resultat-table');
    const lignes = Object.entries(data.valeur).map(([cle, valeur]) => {
        let valeurAffichee = valeur;
        let nombreVal = parseFloat(String(valeur).replace('%', '').trim());

        if (isNaN(nombreVal)) {
            valeurAffichee = "Erreur dans la demande.";
        } else if (resolu === "upfront") {
            let resultat = 100 - nombreVal;
            valeurAffichee = resultat.toFixed(2) + "%";
        } else {
            valeurAffichee = nombreVal.toFixed(2) + "%";
        }
        let ligne1 = "";

        if (cle === "bnp") {
            idSolving = data.id_solving;
            ligne1 += `<tr><td>Id du solving chez ${cle}</td><td>${idSolving}</td></tr>`;
        }
        ligne1 += `<tr><td>${mapping_banques[cle]}</td><td>${valeurAffichee}</td></tr>`;
        return ligne1;
    }).join('');

    table.innerHTML += lignes;
}
*/



// ---- Bouton « Descriptif » : tableau façon termsheet ----------------------
function formatBarriere(valeur) {
    const v = parseFloat(String(valeur).replace(',', '.'));
    if (isNaN(v)) return '— %';
    const delta = v - 100;
    const signe = delta > 0 ? '+' : '';
    return `${v.toFixed(2)}% (${signe}${delta.toFixed(2)}%)`;
}

function formatNominalM(valeurFormatee) {
    const n = parseFloat(nombreBrut(valeurFormatee));
    if (!n) return '—';
    if (n >= 1000000) {
        const m = parseFloat((n / 1000000).toFixed(3));
        return `${m}M`;
    }
    return n.toLocaleString('fr-FR');
}

function genererDescriptifPricer() {
    const typeChoisi = document.querySelector('input[name="pr-type"]:checked').value;
    const typeFinal = typeChoisi === 'Autre' ? $('pr-type-autre').value : typeChoisi;
    const airbagCoche = $('pr-check-airbag').checked;
    const degressiviteCoche = $('pr-check-degressivite').checked;
    const uniteMaturite = document.querySelector('input[name="pr-maturite-unite"]:checked').value === 'Y' ? 'ans' : 'mois';
    const emetteurs = Array.from(document.querySelectorAll('input[name="pr-emetteur"]:checked')).map(cb => cb.value);

    const lignes = [];
    lignes.push(['Type de produit', `${typeFinal}${airbagCoche ? ' AIRBAG' : ''}`]);
    lignes.push(['Maturité', `${$('pr-maturite').value || '—'} ${uniteMaturite} (hors cas de remboursement anticipé)`]);
    lignes.push(['Sous-jacent(s)', $('pr-sous-jacent').value || '—']);
    lignes.push(['Coupon conditionnel', `<b>${$('pr-coupon').value || '—'}% p.a</b>`]);
    lignes.push(['Fréquence de remboursement anticipé', $('pr-frequence').value]);
    lignes.push(['Barrière de remboursement anticipé', formatBarriere($('pr-barriere-remboursement').value)]);
    if (airbagCoche) {
        lignes.push(["Barrière de versement des coupons à l'échéance (AIRBAG)",
            `${formatBarriere($('pr-airbag').value)} -&gt; <b>Final Trigger Level Override (%)</b>`]);
    }
    if (degressiviteCoche) {
        lignes.push(["Dégressivité à l'échéance", formatBarriere($('pr-degressivite').value)]);
    }
    lignes.push(["Barrière de protection du capital à l'échéance", formatBarriere($('pr-barriere-protection').value)]);
    const dateVal = $('pr-date-fixation').value;
    lignes.push(['Date de fixation initiale', dateVal ? dateVal.split('-').reverse().join('/') : '—']);
    lignes.push(['Devise', $('pr-devise').value]);
    lignes.push(['Nominal', formatNominalM($('pr-nominal').value)]);
    lignes.push(['Up-front', `${$('pr-upfront').value || '—'}%`]);
    if ($('pr-check-running').checked) {
        const base = document.querySelector('input[name="pr-running-base"]:checked').value;
        lignes.push(['Encours', `${$('pr-running-montant').value || '—'}% de running On <b>${base.toUpperCase()}</b>`]);
    }
    lignes.push(['Émetteur(s)', emetteurs.length ? emetteurs.join(' / ') : 'Aucun sélectionné']);

    const table = $('pr-descriptif-table');
    table.innerHTML = lignes.map(([label, valeur]) => `
            <tr>
                <td class="pr-d-label">${label} :</td>
                <td class="pr-d-valeur">${valeur}</td>
            </tr>
        `).join('');
    $('pr-resultat-pricer').classList.remove('visible');
    $('pr-resultat-descriptif').classList.add('visible');
    $('pr-resultat-descriptif').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}


// ---- Initialisation au chargement de la page ----
document.addEventListener('DOMContentLoaded', () => {
    // 1. Gestion des écouteurs pour les boutons (remplace les onclick du HTML)
    const btnPricer = $('pr-btn-pricer');
    if (btnPricer) {
        btnPricer.addEventListener('click', lancerPricer);
    }

    const btnDescriptif = $('pr-btn-descriptif');
    if (btnDescriptif) {
        btnDescriptif.addEventListener('click', genererDescriptifPricer);
    }

    // 2. Affichage conditionnel : Type de produit = Autre
    document.querySelectorAll('input[name="pr-type"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const zoneAutre = $('pr-zone-type-autre');
            if (zoneAutre) {
                zoneAutre.classList.toggle('visible', radio.value === 'Autre' && radio.checked);
            }
        });
    });


    // ... (déplacez ici le reste de vos écouteurs : running, strike, format du nominal, etc.)
});