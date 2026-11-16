#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');

function loadBrowserScript(file, context) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  vm.runInNewContext(source, context, { filename: file });
}

const context = { window: {}, console };
context.window.window = context.window;

loadBrowserScript('assets/js/simulator-rules.js', context);

const rules = context.window.MONAIDE_SIMULATION_RULES || [];
const errors = [];
const seen = new Set();
const allowedWhen = new Set([
  'always',
  'urgenceActive',
  'permisN',
  'permisS',
  'permisF',
  'permisL',
  'permisG',
  'sansStatut',
  'needsLamal',
  'needsRi',
  'needsPc',
  'needsPcFamilles',
  'needsAllocationsFamiliales',
  'needsChomageActif',
  'needsLaci',
  'needsOcbe',
  'needsAi',
  'needsJetService',
  'needsSeparationSupport',
  'needsBrapa',
  'needsProchesAidants',
  'needsProInfirmis',
  'needsProSenectute',
  'needsCms',
  'needsFraisMaladieInvalidite',
  'needsAminh',
  'needsPrestationsCommunales',
  'needsDettes',
  'needsAideAlimentaire',
  'needsAidesLogement',
  'needsFallback'
]);

rules.forEach((rule, index) => {
  const label = rule && rule.id ? rule.id : `rule#${index + 1}`;
  if (!rule || typeof rule !== 'object') {
    errors.push(`${label}: règle invalide`);
    return;
  }
  if (!rule.id || !rule.handler || !rule.when) {
    errors.push(`${label}: id, handler ou when manquant`);
  }
  if (!rule.title || !rule.intent || !rule.confidence || !rule.sourceType || !rule.legalRef) {
    errors.push(`${label}: documentation incomplète (title, intent, confidence, sourceType, legalRef requis)`);
  }
  if (!Array.isArray(rule.guardrails) || !rule.guardrails.length) {
    errors.push(`${label}: garde-fous non documentés`);
  }
  if (seen.has(rule.id)) errors.push(`${label}: id en doublon`);
  seen.add(rule.id);
  if (!allowedWhen.has(rule.when)) {
    errors.push(`${label}: condition inconnue "${rule.when}"`);
  }
});

// Guidage des champs à deux niveaux : le message « il reste à préciser » et la règle de
// défilement (haut de la question sous l'en-tête) doivent rester en place.
const simulatorHtml = fs.readFileSync(path.join(root, 'simulateur', 'index.html'), 'utf8');
const simulatorJs = fs.readFileSync(path.join(root, 'assets', 'js', 'simulator.js'), 'utf8');
['statut_sejour', 'logement'].forEach((field) => {
  // Le form-error du bloc est le premier après le select caché du champ ; il doit porter le message partiel.
  const start = simulatorHtml.indexOf('id="' + field + '"');
  const errStart = start === -1 ? -1 : simulatorHtml.indexOf('<div class="form-error"', start);
  const tag = errStart === -1 ? '' : simulatorHtml.slice(errStart, simulatorHtml.indexOf('>', errStart));
  if (!/data-error-partial="[^"]+"/.test(tag)) errors.push(`simulateur/index.html: message partiel (data-error-partial) manquant pour ${field}`);
});
if (!/data-error-partial/.test(simulatorJs)) errors.push('simulator.js: lecture de data-error-partial absente');
if (!/var distance = rect\.top - topLimit;/.test(simulatorJs)) errors.push('simulator.js: le défilement vers la question suivante doit amener son haut sous l’en-tête');

if (!rules.length) errors.push('Aucune règle simulateur trouvée');
if (rules[rules.length - 1] && rules[rules.length - 1].id !== 'fallback') {
  errors.push('La règle de fallback devrait rester en dernière position');
}

console.log(`Simulateur: ${rules.length} règles contrôlées`);

if (errors.length) {
  console.error(`Erreurs: ${errors.length}`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log('Structure simulateur OK: règles ordonnées et conditions reconnues.');
