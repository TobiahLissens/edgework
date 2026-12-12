import type { L } from '../i18n';

/** Positive GOE bullets and error reductions, from ISU Communication No. 2788 (2026/27), single skating. */
const l = (en: string, nl: string): L => ({ en, nl });

export type GoeGroup = 'jump' | 'spin' | 'stsq' | 'chsq' | 'chsp';

export const PLUS_GOE: Record<GoeGroup, L[]> = {
  jump: [
    l('Very good height and very good length (of all jumps in a combo or sequence)', 'Zeer goede hoogte en zeer goede lengte (van alle sprongen in een combinatie of serie)'),
    l('Good take-off and landing', 'Goede afzet en landing'),
    l('Effortless throughout (including rhythm in a combo or sequence)', 'Moeiteloos van begin tot eind (ook het ritme in een combinatie of serie)'),
    l('Steps before the jump, or an unexpected or creative entry or exit', 'Stappen voor de sprong, of een onverwachte of creatieve in- of uitgang'),
    l('Very good body position from take-off to landing', 'Zeer goede lichaamshouding van afzet tot landing'),
    l('Element matches the music', 'Element past bij de muziek')
  ],
  spin: [
    l('Good speed and/or acceleration during the spin', 'Goede snelheid en/of versnelling tijdens de pirouette'),
    l('Good, controlled, clear positions (including height and air or landing position in a flying spin)', 'Goede, gecontroleerde, duidelijke posities (ook hoogte en lucht- of landingshouding bij een vliegende pirouette)'),
    l('Effortless throughout', 'Moeiteloos van begin tot eind'),
    l('Keeping the spin centred', 'De pirouette gecentreerd houden'),
    l('Creativity', 'Creativiteit'),
    l('Element matches the music', 'Element past bij de muziek')
  ],
  stsq: [
    l('Deep edges, clean steps and turns, control of the whole body', 'Diepe kanten, zuivere stappen en draaien, controle over het hele lichaam'),
    l('Element matches the music', 'Element past bij de muziek'),
    l('Effortless throughout, with good energy, flow and execution', 'Moeiteloos, met goede energie, doorglijden en uitvoering'),
    l('Creative body movements, including variations of the free foot', 'Creatieve lichaamsbewegingen, ook variaties met de vrije voet'),
    l('Good ice coverage or an interesting pattern', 'Goede ijsdekking of een interessant patroon'),
    l('Good acceleration and deceleration', 'Goede versnelling en vertraging')
  ],
  chsq: [
    l('Matches the music and reflects the concept or character of the program', 'Past bij de muziek en weerspiegelt het concept of karakter van het programma'),
    l('Creativity', 'Creativiteit'),
    l('Effortless throughout, with good energy, flow and execution', 'Moeiteloos, met goede energie, doorglijden en uitvoering'),
    l('Varied directions and pattern', 'Gevarieerde richtingen en patroon'),
    l('Good clarity and precision', 'Goede duidelijkheid en precisie'),
    l('Excellent commitment and control of the whole body', 'Uitstekende inzet en controle over het hele lichaam')
  ],
  chsp: [
    l('Matches the music and reflects the concept or character of the program', 'Past bij de muziek en weerspiegelt het concept of karakter van het programma'),
    l('Creativity', 'Creativiteit'),
    l('Effortless throughout', 'Moeiteloos van begin tot eind'),
    l('A highlight of the program', 'Een hoogtepunt van het programma'),
    l('Good controlled positions matching the music', 'Goed gecontroleerde posities die bij de muziek passen'),
    l('Intentional use of speed matching the music', 'Bewust gebruik van snelheid dat bij de muziek past')
  ]
};

export interface Reduction { what: L; range: string }

const r = (range: string, en: string, nl: string): Reduction => ({ range, what: l(en, nl) });

export const ERRORS: Record<'jump' | 'spin' | 'steps' | 'choreo', Reduction[]> = {
  jump: [
    r('−5', 'Fall', 'Val'),
    r('−3 to −4', 'Downgraded (<<), landing on two feet, stepping out of the landing, two three turns between jumps', 'Gedowngraded (<<), landing op twee voeten, uitstappen bij de landing, twee drieën tussen sprongen'),
    r('−2 to −4', 'Wrong edge take-off on flip or Lutz (e)', 'Afzet op de verkeerde kant bij flip of Lutz (e)'),
    r('−2 to −3', 'Under-rotated (<), poor take-off, touch down with both hands', 'Onderroteerd (<), slechte afzet, aantikken met beide handen'),
    r('−1 to −3', 'Weak landing, poor speed, height or air position, long preparation, unclear edge (!), touch down with one hand or the free foot', 'Zwakke landing, weinig snelheid, hoogte of luchthouding, lange voorbereiding, onduidelijke kant (!), aantikken met één hand of de vrije voet'),
    r('−2', 'Landed on the quarter (q)', 'Geland op het kwart (q)'),
    r('−1', 'Less than a quarter missing (no call)', 'Minder dan een kwart te kort (geen call)')
  ],
  spin: [
    r('−5', 'Fall', 'Val'),
    r('−3 to −4', 'Missing 3 or more revolutions', '3 of meer omwentelingen te weinig'),
    r('−2 to −3', 'Change of foot poorly done, poor fly with incorrect take-off or landing', 'Slechte voetwissel, slechte vlucht met verkeerde afzet of landing'),
    r('−1 to −3', 'Travelling, slowing down, poor or awkward positions, touch down, loss of balance, poor exit', 'Verplaatsen, vertragen, slechte of onhandige posities, aantikken, evenwichtsverlies, slechte uitgang'),
    r('−1 to −2', 'Missing 1 or 2 revolutions', '1 of 2 omwentelingen te weinig')
  ],
  steps: [
    r('−5', 'Fall', 'Val'),
    r('−1 to −4', 'Partly or fully not matching the music', 'Gedeeltelijk of helemaal niet op de muziek'),
    r('−1 to −3', 'Poor quality of steps, turns or body positions, lack of flow and energy, stumble', 'Slechte kwaliteit van stappen, draaien of houding, gebrek aan doorglijden en energie, struikelen'),
    r('−1', 'Short program: listed jumps of more than 1½ revolutions', 'Korte kür: sprongen van meer dan 1½ omwenteling')
  ],
  choreo: [
    r('−5', 'Fall', 'Val'),
    r('−1 to −4', 'Partly or fully not matching the music', 'Gedeeltelijk of helemaal niet op de muziek'),
    r('−2 to −3', 'Lack of connection between movements', 'Gebrek aan verbinding tussen de bewegingen'),
    r('−1 to −3', 'Does not highlight the choreography, poor movements, loss of control, lack of energy, small pattern', 'Laat de choreografie niet zien, slechte bewegingen, controleverlies, gebrek aan energie, klein patroon')
  ]
};

/** Step sequence level features (2788, single skating). */
export const STSQ_FEATURES: L[] = [
  l('Variety (level 3) or complexity (level 4) of difficult turns and steps throughout (compulsory)', 'Variatie (niveau 3) of complexiteit (niveau 4) aan moeilijke draaien en stappen doorheen de serie (verplicht)'),
  l('Rotations in both directions, each covering at least ⅓ of the pattern', 'Rotaties in beide richtingen, elk over minstens ⅓ van het patroon'),
  l('Body movements for at least ⅓ of the pattern', 'Lichaamsbewegingen over minstens ⅓ van het patroon'),
  l('Two combinations of 3 difficult turns on different feet, with continuous flow', 'Twee combinaties van 3 moeilijke draaien op verschillende voeten, vloeiend uitgevoerd'),
  l('Body movements included in a combination of 3 difficult turns', 'Lichaamsbewegingen binnen een combinatie van 3 moeilijke draaien')
];
