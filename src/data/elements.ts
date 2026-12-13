import type { L } from '../i18n';
import type { Jump } from '../lib/sov';
import { LOOP_TURN_ICON, TWIZZLE_ICON } from '../lib/tracings';
import type { FigureMove } from '../lib/figure';

export type Category = 'jump' | 'spin' | 'turn' | 'step' | 'sequence' | 'move';
export type TurnKind = 'three' | 'bracket' | 'rocker' | 'counter' | 'twizzle' | 'loop';
export type StepKind = 'mohawk' | 'choctaw';
export type SpinPos = 'U' | 'S' | 'C' | 'L' | 'Co';

export interface Video {
  id: string;
  title: string;
  /** What this video covers, when it is narrower or wider than the page. */
  note?: L;
}

/** Edge written for a counter-clockwise skater, e.g. "LBO". Flipped for clockwise skaters. */
export interface JumpInfo {
  jump: Jump;
  toe: boolean;
  takeoff: string;
  landing: string;
  /** Foot whose toe pick assists, for a counter-clockwise skater. */
  toeFoot?: 'L' | 'R';
  /** Usual entry, for quiz clues. */
  entry: L;
}

/** A move with no ISU code of its own: how many feet, which edges, where it is seen. */
export interface MoveInfo {
  kind: FigureMove;
  feet: 'one' | 'two' | 'air';
  edges: L;
  where: L;
}

export interface Element {
  id: string;
  category: Category;
  name: L;
  /** Short code shown on cards: an ISU code where one exists, empty for moves that have none. */
  code: string;
  aka?: L;
  summary: L;
  description: L;
  difficulty: 1 | 2 | 3;
  /** SVG path in a 64×32 box for the card. */
  trace: string;
  /** Search words beyond the name and code. */
  keywords?: string[];
  jump?: JumpInfo;
  spin?: { position: SpinPos; flying: boolean; changeFoot: boolean };
  sequence?: { base: 'StSq' | 'ChSq' | 'ChSp'; levels: boolean };
  turn?: { kind: TurnKind };
  step?: { kind: StepKind };
  move?: MoveInfo;
  videos?: Video[];
  related?: string[];
}

const l = (en: string, nl: string): L => ({ en, nl });

export const ELEMENTS: Element[] = [
  // ---------------- Jumps ----------------
  {
    id: 'toe-loop',
    category: 'jump',
    name: l('Toe loop', 'Toeloop'),
    code: 'T',
    summary: l('The simplest toe jump, taken off and landed on the same back outside edge.', 'De eenvoudigste teensprong, met afzet en landing op dezelfde achterwaartse buitenkant.'),
    description: l(
      'Taken off from a back outside edge with help from the other foot’s toe pick, and landed on the same back outside edge. Because it is the easiest jump to rotate, it is often the second jump in a combination.',
      'Afzet vanaf een achterwaartse buitenkant, geholpen door het teenijzer van de andere voet, en landing op dezelfde achterwaartse buitenkant. Omdat hij het makkelijkst te roteren is, is hij vaak de tweede sprong in een combinatie.'
    ),
    difficulty: 1,
    trace: 'M4 26 C 18 28, 34 24, 46 14 M50 10 l2 -2 M54 8 h0.1',
    keywords: ['toeloop', 'toe-loop', 'teensprong'],
    jump: { jump: 'T', toe: true, takeoff: 'RBO', landing: 'RBO', toeFoot: 'L', entry: l('a forward inside three turn', 'een voorwaartse binnendrie') },
    videos: [{ id: '6a3URzAHPGQ', title: 'How To Do The Toe Loop Jump - In Figure Skates!' }],
    related: ['loop', 'flip']
  },
  {
    id: 'salchow',
    category: 'jump',
    name: l('Salchow', 'Salchow'),
    code: 'S',
    summary: l('An edge jump from a back inside edge, with a swing of the free leg.', 'Een kantsprong vanaf een achterwaartse binnenkant, met een zwaai van het vrije been.'),
    description: l(
      'Taken off from a back inside edge with no toe pick. The free leg swings forward and around to lift the skater into the air. Landed on the opposite foot’s back outside edge.',
      'Afzet vanaf een achterwaartse binnenkant zonder teenijzer. Het vrije been zwaait naar voren en rond om de schaatser omhoog te brengen. Landing op de achterwaartse buitenkant van de andere voet.'
    ),
    difficulty: 1,
    trace: 'M4 24 C 14 26, 22 22, 26 14 C 28 22, 40 24, 50 14 M55 10 h0.1',
    keywords: ['salchow', 'sal'],
    jump: { jump: 'S', toe: false, takeoff: 'LBI', landing: 'RBO', entry: l('a forward outside three turn', 'een voorwaartse buitendrie') },
    videos: [{ id: 'HtaJjqL64lE', title: 'How To Do A Salchow Jump in Figure Skates!' }],
    related: ['flip', 'loop']
  },
  {
    id: 'loop',
    category: 'jump',
    name: l('Loop', 'Loop (Rittberger)'),
    code: 'Lo',
    aka: l('Rittberger', 'Rittberger'),
    summary: l('An edge jump taken off and landed on the same back outside edge.', 'Een kantsprong met afzet en landing op dezelfde achterwaartse buitenkant.'),
    description: l(
      'Taken off from a back outside edge without a toe pick and landed on the same foot and edge. The legs stay crossed close together on takeoff, so the skater has to make all the lift from the edge.',
      'Afzet vanaf een achterwaartse buitenkant zonder teenijzer, en landing op dezelfde voet en kant. De benen blijven bij de afzet gekruist dicht bij elkaar, dus alle hoogte moet uit de kant komen.'
    ),
    difficulty: 2,
    trace: 'M4 24 C 18 24, 30 20, 36 12 a6 6 0 1 1 6 6 C 48 18, 54 16, 60 12',
    keywords: ['rittberger', 'loop'],
    jump: { jump: 'Lo', toe: false, takeoff: 'RBO', landing: 'RBO', entry: l('back crossovers, then a check on the right back outside edge', 'achterwaartse overstappen, dan stilhouden op de rechter achterwaartse buitenkant') },
    videos: [{ id: 'StACSROyvo8', title: 'How To Do The Loop Jump In Figure Skates! - Rittberger Jump Tutorial' }],
    related: ['toe-loop', 'euler']
  },
  {
    id: 'flip',
    category: 'jump',
    name: l('Flip', 'Flip'),
    code: 'F',
    summary: l('A toe jump from a back inside edge.', 'Een teensprong vanaf een achterwaartse binnenkant.'),
    description: l(
      'Taken off from a back inside edge with the other foot’s toe pick, usually straight out of a forward three turn or a mohawk. The edge must stay clearly inside: drifting to the outside gets an “e” or “!” call.',
      'Afzet vanaf een achterwaartse binnenkant met het teenijzer van de andere voet, meestal direct na een voorwaartse drie of een mohawk. De kant moet duidelijk binnen blijven: wie naar buiten afglijdt, krijgt een “e”- of “!”-call.'
    ),
    difficulty: 2,
    trace: 'M4 24 C 12 24, 18 22, 22 16 L25 22 C 34 26, 44 22, 52 12 M56 8 h0.1',
    keywords: ['flip', 'toe'],
    jump: { jump: 'F', toe: true, takeoff: 'LBI', landing: 'RBO', toeFoot: 'R', entry: l('a forward outside three turn or a mohawk', 'een voorwaartse buitendrie of een mohawk') },
    videos: [
      { id: 'sKc7D8Ks7w4', title: 'How To Do A Flip Jump - In Figure Skates!', note: l('Flip tutorial', 'Flip-uitleg') },
      { id: 'MGRgd--lWUk', title: 'Flip Jump Exercises for Figure Skaters', note: l('Flip drills', 'Flip-oefeningen') }
    ],
    related: ['lutz', 'salchow']
  },
  {
    id: 'lutz',
    category: 'jump',
    name: l('Lutz', 'Lutz'),
    code: 'Lz',
    summary: l('A toe jump from a back outside edge, rotating against the curve.', 'Een teensprong vanaf een achterwaartse buitenkant, die tegen de boog in draait.'),
    description: l(
      'Taken off from a back outside edge with a toe pick, usually after a long diagonal glide. The skater rotates against the curve of the entry edge, which is what makes it so hard to do cleanly.',
      'Afzet vanaf een achterwaartse buitenkant met het teenijzer, meestal na een lange diagonale glijfase. De schaatser draait tegen de boog van de ingangskant in, en dat maakt hem zo moeilijk om zuiver te springen.'
    ),
    difficulty: 3,
    trace: 'M4 22 C 20 24, 38 22, 50 10 M55 6 h0.1',
    keywords: ['lutz', 'toe'],
    jump: { jump: 'Lz', toe: true, takeoff: 'LBO', landing: 'RBO', toeFoot: 'R', entry: l('a long glide on a back outside edge', 'een lange glijfase op een achterwaartse buitenkant') },
    videos: [
      { id: 'Dti3fNip9sM', title: 'Learn To Do A Lutz Jump - In Figure Skates!', note: l('Lutz tutorial', 'Lutz-uitleg') },
      { id: 'KVR683U_ddw', title: 'Lutz Jump Exercises for Figure Skaters', note: l('Lutz drills', 'Lutz-oefeningen') }
    ],
    related: ['flip', 'toe-loop']
  },
  {
    id: 'axel',
    category: 'jump',
    name: l('Axel', 'Axel'),
    code: 'A',
    summary: l('The only jump taken off forward, with an extra half revolution.', 'De enige sprong met een voorwaartse afzet, met een extra halve omwenteling.'),
    description: l(
      'Taken off from a forward outside edge and landed backward on the other foot, so it always has an extra half revolution: a single Axel turns 1½ times, a triple 3½. Short programs must include one.',
      'Afzet vanaf een voorwaartse buitenkant en achterwaartse landing op de andere voet, dus er zit altijd een extra halve omwenteling in: een enkele Axel draait 1½ keer, een driedubbele 3½ keer. Elke korte kür moet er een bevatten.'
    ),
    difficulty: 3,
    trace: 'M4 10 C 16 12, 26 18, 32 24 M36 26 C 44 26, 54 22, 60 14',
    keywords: ['axel', 'axel paulsen'],
    jump: { jump: 'A', toe: false, takeoff: 'LFO', landing: 'RBO', entry: l('a glide on a forward outside edge, often after back crossovers', 'een glijfase op een voorwaartse buitenkant, vaak na achterwaartse overstappen') },
    videos: [{ id: 'SOhFsUufCNM', title: 'Axel Jump Tutorial: Take Off, Skating Foot, Free Side & How to Start Rotation' }],
    related: ['loop', 'lutz']
  },
  {
    id: 'euler',
    category: 'jump',
    name: l('Euler', 'Euler'),
    code: 'Eu',
    aka: l('Half loop', 'Halve loop'),
    summary: l('A one-revolution linking jump used inside combinations.', 'Een verbindingssprong van één omwenteling, gebruikt in combinaties.'),
    description: l(
      'Taken off like a loop from a back outside edge and landed on the other foot’s back inside edge, so the next jump can be a Salchow or flip. It has no value of its own in a combination and does not count as one of the listed jumps. In the free skate it can be used once between two listed jumps; it is not allowed in the short program combination.',
      'Afzet zoals een loop vanaf een achterwaartse buitenkant, landing op de achterwaartse binnenkant van de andere voet, zodat de volgende sprong een salchow of flip kan zijn. In een combinatie heeft hij geen eigen waarde en telt hij niet als een van de sprongen. In de vrije kür mag hij één keer tussen twee sprongen; in de combinatie van de korte kür mag hij niet.'
    ),
    difficulty: 2,
    trace: 'M4 22 C 16 22, 24 18, 28 12 M32 10 C 38 16, 48 20, 60 20',
    keywords: ['euler', 'half loop', 'halve loop', 'thoren'],
    jump: { jump: 'Lo', toe: false, takeoff: 'RBO', landing: 'LBI', entry: l('the landing of the jump before it', 'de landing van de sprong ervoor') },
    videos: [{ id: '3hUA8Az_4vs', title: 'How To Do A Euler Jump / Half Loop Jump' }],
    related: ['loop', 'salchow', 'flip']
  },

  // ---------------- Spins ----------------
  {
    id: 'upright-spin',
    category: 'spin',
    name: l('Upright spin', 'Staande pirouette'),
    code: 'USp',
    summary: l('Spinning on one foot with the body upright.', 'Draaien op één voet met het lichaam rechtop.'),
    description: l(
      'Any spin in an upright position with the spinning leg straight or slightly bent. Variations include the scratch spin, the crossfoot spin and the Biellmann. It can be entered with a jump (flying) or done on both feet with a change of foot.',
      'Elke pirouette in een rechtopstaande houding met het draaibeen gestrekt of licht gebogen. Varianten zijn onder meer de scratchpirouette, de kruisvoetpirouette en de Biellmann. Hij kan met een sprong worden ingezet (vliegend) of op beide voeten met een voetwissel.'
    ),
    difficulty: 1,
    trace: 'M32 16 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M32 16 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0',
    keywords: ['scratch', 'biellmann', 'crossfoot', 'staande', 'pirouette', 'spin'],
    spin: { position: 'U', flying: true, changeFoot: true },
    videos: [{ id: 'RkEqkuRy2xA', title: 'Learn Upright Spins: Beginner-Friendly Tips & Drills' }],
    related: ['layback-spin', 'combination-spin']
  },
  {
    id: 'sit-spin',
    category: 'spin',
    name: l('Sit spin', 'Zitpirouette'),
    code: 'SSp',
    summary: l('Spinning low, with the skating knee bent at least to a right angle.', 'Laag draaien, met de knie van het draaibeen minstens in een rechte hoek.'),
    description: l(
      'The skater spins with the skating thigh at least parallel to the ice and the free leg held out in front or to the side. Difficult variations include the broken leg, the pancake and the cannonball.',
      'De schaatser draait met de dij van het draaibeen minstens evenwijdig aan het ijs en het vrije been naar voren of opzij. Moeilijke varianten zijn onder meer de broken leg, de pancake en de cannonball.'
    ),
    difficulty: 2,
    trace: 'M32 16 m-13 0 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 M32 16 m-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M32 16 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0',
    keywords: ['sit', 'zit', 'pancake', 'cannonball', 'pirouette', 'spin'],
    spin: { position: 'S', flying: true, changeFoot: true },
    videos: [{ id: 'gy5ais3A1qU', title: 'How To Do A Sit Spin Tutorial ~Figure Skating' }],
    related: ['camel-spin', 'combination-spin']
  },
  {
    id: 'camel-spin',
    category: 'spin',
    name: l('Camel spin', 'Camelpirouette'),
    code: 'CSp',
    aka: l('Arabesque spin', 'Arabesquepirouette'),
    summary: l('Spinning with the free leg extended back at hip height or higher.', 'Draaien met het vrije been naar achteren gestrekt op heuphoogte of hoger.'),
    description: l(
      'The skater spins with the free leg extended behind, knee higher than the hip, like a spiral. Difficult variations include the forward, sideways and upward camel. The flying camel is entered with a jump from a forward outside edge.',
      'De schaatser draait met het vrije been naar achteren gestrekt, de knie hoger dan de heup, zoals bij een spiraal. Moeilijke varianten zijn onder meer de voorwaartse, zijwaartse en opwaartse camel. De vliegende camel wordt ingezet met een sprong vanaf een voorwaartse buitenkant.'
    ),
    difficulty: 2,
    trace: 'M32 16 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 M18 16 H6',
    keywords: ['camel', 'arabesque', 'pirouette', 'spin'],
    spin: { position: 'C', flying: true, changeFoot: true },
    videos: [{ id: 'PCROWY0l3v8', title: 'Learn To Do The Camel Spin in Figure Skates!' }],
    related: ['sit-spin', 'combination-spin']
  },
  {
    id: 'layback-spin',
    category: 'spin',
    name: l('Layback spin', 'Laybackpirouette'),
    code: 'LSp',
    summary: l('An upright spin with the head and shoulders dropped back.', 'Een staande pirouette met hoofd en schouders naar achteren gebogen.'),
    description: l(
      'An upright spin with the head and shoulders arched backward or sideways and the back bent. It has extra level features: a clear change from backward to sideways, and a Biellmann position after the layback.',
      'Een staande pirouette met hoofd en schouders naar achteren of opzij gebogen en een holle rug. Ze heeft extra niveaukenmerken: een duidelijke wissel van achterwaarts naar zijwaarts, en een Biellmann-positie na de layback.'
    ),
    difficulty: 2,
    trace: 'M32 16 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 M24 8 C 28 4, 36 4, 40 8',
    keywords: ['layback', 'biellmann', 'pirouette', 'spin'],
    spin: { position: 'L', flying: true, changeFoot: true },
    videos: [{ id: '7suDzMRowC0', title: 'Learn To Do A Layback Spin- In Figure Skates!' }],
    related: ['upright-spin']
  },
  {
    id: 'combination-spin',
    category: 'spin',
    name: l('Combination spin', 'Combinatiepirouette'),
    code: 'CoSp',
    summary: l('One spin that moves through two or three basic positions.', 'Eén pirouette die door twee of drie basisposities gaat.'),
    description: l(
      'A spin that changes between the basic positions (camel, sit and upright) without stopping. It needs at least two basic positions with two revolutions in each to earn the full base value. With a change of foot it becomes a CCoSp, the most common spin in a program.',
      'Een pirouette die zonder te stoppen wisselt tussen de basisposities (camel, zit en staand). Er zijn minstens twee basisposities met elk twee omwentelingen nodig voor de volledige basiswaarde. Met een voetwissel wordt het een CCoSp, de meest voorkomende pirouette in een programma.'
    ),
    difficulty: 3,
    trace: 'M18 16 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 M46 16 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 M28 16 H36',
    keywords: ['combination', 'combo', 'ccosp', 'combinatie', 'pirouette', 'spin'],
    spin: { position: 'Co', flying: true, changeFoot: true },
    related: ['camel-spin', 'sit-spin', 'upright-spin']
  },
  {
    id: 'choreo-spin',
    category: 'sequence',
    name: l('Choreographic spin', 'Choreografische pirouette'),
    code: 'ChSp',
    summary: l('A spin made to show off the choreography, with a fixed value.', 'Een pirouette die de choreografie laat zien, met een vaste waarde.'),
    description: l(
      'At least three revolutions in a row on one or two blades, in any position, basic or not. Changes of foot are allowed. It has a fixed base value and is judged only by GOE, and its positions do not count as used for the other spins.',
      'Minstens drie omwentelingen na elkaar op één of twee ijzers, in elke houding, basis of niet. Voetwissels mogen. Ze heeft een vaste basiswaarde, wordt alleen via GOE beoordeeld, en haar posities tellen niet als gebruikt voor de andere pirouettes.'
    ),
    difficulty: 2,
    trace: 'M32 16 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M44 8 l6 -4 M46 12 l8 -2',
    keywords: ['choreographic spin', 'chsp', 'choreo'],
    sequence: { base: 'ChSp', levels: false },
    related: ['choreo-sequence', 'combination-spin']
  },

  // ---------------- Turns ----------------
  {
    id: 'three-turn',
    category: 'turn',
    name: l('Three turn', 'Drie (driedraai)'),
    code: '3-turn',
    summary: l('A one-foot turn that rotates with the curve and changes edge.', 'Een draai op één voet die met de boog mee draait en van kant wisselt.'),
    description: l(
      'A one-foot turn from forward to backward, or back to forward, that rotates with the curve. The edge changes from outside to inside or the other way, and the blade leaves a tracing shaped like the number 3.',
      'Een draai op één voet van vooruit naar achteruit, of omgekeerd, die met de boog mee draait. De kant wisselt van buiten naar binnen of andersom, en het ijzer laat een spoor na in de vorm van het cijfer 3.'
    ),
    difficulty: 1,
    trace: 'M4 24 C 18 22, 28 16, 32 6 C 36 16, 46 22, 60 24',
    keywords: ['three', 'drie', '3', 'driedraai'],
    turn: { kind: 'three' },
    related: ['bracket', 'mohawk']
  },
  {
    id: 'bracket',
    category: 'turn',
    name: l('Bracket', 'Bracket'),
    code: 'Br',
    summary: l('A one-foot turn that rotates against the curve and changes edge.', 'Een draai op één voet die tegen de boog in draait en van kant wisselt.'),
    description: l(
      'Like a three turn, the edge changes and the skater stays on the same circle, but the body rotates against the curve. The cusp points out of the circle, so the tracing looks like a curly bracket.',
      'Net als bij een drie wisselt de kant en blijft de schaatser op dezelfde cirkel, maar het lichaam draait tegen de boog in. De punt wijst uit de cirkel, zodat het spoor op een accolade lijkt.'
    ),
    difficulty: 2,
    trace: 'M4 8 C 18 10, 28 16, 32 26 C 36 16, 46 10, 60 8',
    keywords: ['bracket', 'beugel'],
    turn: { kind: 'bracket' },
    videos: [{ id: 'xPqP2LQxwmg', title: 'How To Do Bracket Turns in Figure Skates', note: l('brackets in general, not this exact variant', 'brackets in het algemeen, niet precies deze variant') }],
    related: ['three-turn', 'counter']
  },
  {
    id: 'rocker',
    category: 'turn',
    name: l('Rocker', 'Rocker'),
    code: 'Rk',
    summary: l('A one-foot turn that keeps the edge and switches circle, rotating with the curve.', 'Een draai op één voet die de kant houdt en van cirkel wisselt, met de boog mee.'),
    description: l(
      'The skater turns on one foot, keeping the same edge, and moves onto a new circle that curves the other way. The body rotates with the curve of the first circle, so the cusp points into it.',
      'De schaatser draait op één voet, houdt dezelfde kant en gaat over op een nieuwe cirkel die de andere kant op buigt. Het lichaam draait met de boog van de eerste cirkel mee, dus de punt wijst erin.'
    ),
    difficulty: 3,
    trace: 'M4 26 C 14 12, 24 8, 32 12 C 40 16, 50 14, 60 4',
    keywords: ['rocker'],
    turn: { kind: 'rocker' },
    videos: [{ id: 'D16dJ8t3QNs', title: 'How to Learn Rocker Turns/Step-by-Step Tutorial for Skaters', note: l('all rocker turns, not this exact variant', 'alle rockers, niet precies deze variant') }],
    related: ['counter', 'three-turn']
  },
  {
    id: 'counter',
    category: 'turn',
    name: l('Counter', 'Counter'),
    code: 'Ct',
    summary: l('A one-foot turn that keeps the edge and switches circle, rotating against the curve.', 'Een draai op één voet die de kant houdt en van cirkel wisselt, tegen de boog in.'),
    description: l(
      'Like a rocker, the edge stays the same and the skater moves onto a new circle, but the body rotates against the curve of the first circle, so the cusp points out of it.',
      'Net als bij een rocker blijft de kant gelijk en gaat de schaatser over op een nieuwe cirkel, maar het lichaam draait tegen de boog van de eerste cirkel in, dus de punt wijst eruit.'
    ),
    difficulty: 3,
    trace: 'M4 6 C 14 20, 24 24, 32 20 C 40 16, 50 18, 60 28',
    keywords: ['counter', 'tegendraai'],
    turn: { kind: 'counter' },
    related: ['rocker', 'bracket']
  },
  {
    id: 'twizzle',
    category: 'turn',
    name: l('Twizzle', 'Twizzle'),
    code: 'Tw',
    summary: l('A travelling turn of one or more fast rotations on one foot.', 'Een verplaatsende draai met één of meer snelle rotaties op één voet.'),
    description: l(
      'A continuous, quick rotation on one foot that keeps travelling across the ice rather than spinning on the spot. In a step sequence a twizzle needs at least two revolutions to count as a difficult turn.',
      'Een doorlopende, snelle rotatie op één voet die over het ijs blijft bewegen in plaats van ter plaatse te draaien. In een stappenserie moet een twizzle minstens twee omwentelingen hebben om als moeilijke draai te tellen.'
    ),
    difficulty: 3,
    trace: TWIZZLE_ICON,
    keywords: ['twizzle'],
    turn: { kind: 'twizzle' },
    videos: [{ id: '9jtXH-cnyeo', title: 'How To Do A Twizzle! - Figure Skating Tutorial' }],
    related: ['three-turn', 'loop-turn']
  },
  {
    id: 'loop-turn',
    category: 'turn',
    name: l('Loop turn', 'Lusdraai'),
    code: 'Lp',
    summary: l('A one-foot turn that traces a small loop and keeps the edge.', 'Een draai op één voet die een kleine lus trekt en de kant houdt.'),
    description: l(
      'The skater rotates through a small, rounded loop on one foot, staying on the same edge and direction. Unlike the other turns there is no cusp: the tracing stays smooth all the way round.',
      'De schaatser draait op één voet door een kleine, ronde lus en blijft op dezelfde kant en richting. Anders dan bij de andere draaien is er geen punt: het spoor blijft helemaal rond.'
    ),
    difficulty: 3,
    trace: LOOP_TURN_ICON,
    keywords: ['loop turn', 'lus'],
    turn: { kind: 'loop' },
    related: ['twizzle', 'rocker']
  },

  // ---------------- Steps ----------------
  {
    id: 'mohawk',
    category: 'step',
    name: l('Mohawk', 'Mohawk'),
    code: 'Mo',
    summary: l('A step from one foot to the other that changes direction and keeps the edge type.', 'Een stap van de ene naar de andere voet die van richting wisselt en de soort kant houdt.'),
    description: l(
      'The skater steps from forward to backward, or back to forward, onto the other foot. The edge type stays the same: inside to inside, or outside to outside. The tracing keeps curving the same way, like the letter C.',
      'De schaatser stapt van vooruit naar achteruit, of omgekeerd, op de andere voet. De soort kant blijft gelijk: binnen naar binnen, of buiten naar buiten. Het spoor blijft dezelfde kant op buigen, zoals de letter C.'
    ),
    difficulty: 1,
    trace: 'M10 16 a10 10 0 1 0 20 0 M34 16 a10 10 0 1 1 20 0',
    keywords: ['mohawk', 'c-step'],
    step: { kind: 'mohawk' },
    related: ['choctaw', 'three-turn']
  },
  {
    id: 'choctaw',
    category: 'step',
    name: l('Choctaw', 'Choctaw'),
    code: 'Cho',
    summary: l('A step from one foot to the other that changes direction and edge type.', 'Een stap van de ene naar de andere voet die van richting en soort kant wisselt.'),
    description: l(
      'The skater steps from forward to backward, or back to forward, onto the other foot, and switches edge type: inside to outside, or outside to inside. The tracing reverses its curve, like the letter S.',
      'De schaatser stapt van vooruit naar achteruit, of omgekeerd, op de andere voet en wisselt van soort kant: binnen naar buiten, of buiten naar binnen. Het spoor buigt de andere kant op, zoals de letter S.'
    ),
    difficulty: 2,
    trace: 'M4 24 C 14 4, 24 4, 32 16 S 50 28, 60 8',
    keywords: ['choctaw', 's-step'],
    step: { kind: 'choctaw' },
    related: ['mohawk', 'counter']
  },

  // ---------------- Sequences ----------------
  {
    id: 'step-sequence',
    category: 'sequence',
    name: l('Step sequence', 'Stappenserie'),
    code: 'StSq',
    summary: l('A pattern of turns and steps across the ice, levelled by difficulty.', 'Een patroon van draaien en stappen over het ijs, met een niveau naar moeilijkheid.'),
    description: l(
      'A sequence of difficult turns and steps that covers the ice, done in time with the music. Its level, from basic to 4, depends on the variety of turns, rotation in both directions, body movement, and two combinations of three difficult turns on different feet.',
      'Een serie moeilijke draaien en stappen over het ijs, op het ritme van de muziek. Het niveau, van basis tot 4, hangt af van de variatie aan draaien, rotatie in beide richtingen, lichaamsbeweging, en twee combinaties van drie moeilijke draaien op verschillende voeten.'
    ),
    difficulty: 3,
    trace: 'M4 24 C 12 8, 20 8, 24 16 C 28 24, 36 24, 40 16 C 44 8, 52 8, 60 20',
    keywords: ['step sequence', 'stsq', 'footwork', 'stappenserie', 'pasjes'],
    sequence: { base: 'StSq', levels: true },
    related: ['choreo-sequence', 'three-turn', 'bracket', 'rocker', 'counter', 'twizzle', 'loop-turn']
  },
  {
    id: 'choreo-sequence',
    category: 'sequence',
    name: l('Choreographic sequence', 'Choreografische serie'),
    code: 'ChSq',
    summary: l('A free-form sequence of skating moves that shows off the choreography.', 'Een vrije serie schaatsbewegingen die de choreografie laat zien.'),
    description: l(
      'At least two different skating movements, such as spirals, spread eagles, Ina Bauers, hydroblading, jumps of up to two revolutions or spins, linked by steps and turns. The pattern is free but must be clearly visible. It has a fixed base value and is judged only by GOE.',
      'Minstens twee verschillende schaatsbewegingen, zoals spiralen, spread eagles, Ina Bauers, hydroblading, sprongen tot twee omwentelingen of pirouettes, verbonden door stappen en draaien. Het patroon is vrij maar moet duidelijk zichtbaar zijn. Ze heeft een vaste basiswaarde en wordt alleen via GOE beoordeeld.'
    ),
    difficulty: 2,
    trace: 'M4 20 C 16 4, 28 4, 32 16 C 36 28, 48 28, 60 12',
    keywords: ['choreo', 'chsq', 'spiral', 'spread eagle', 'ina bauer', 'hydroblade'],
    sequence: { base: 'ChSq', levels: false },
    related: ['step-sequence', 'choreo-spin', 'spiral', 'ina-bauer']
  },
  // ---------------- Moves ----------------
  {
    id: 'ina-bauer',
    category: 'move',
    name: l('Ina Bauer', 'Ina Bauer'),
    code: '',
    summary: l('Gliding on two feet on parallel tracks, one foot skating forward and the other backward, often with the back arched.', 'Glijden op twee voeten op evenwijdige sporen, de ene voet vooruit en de andere achteruit, vaak met een holle rug.'),
    description: l(
      'Both feet are on the ice on separate, parallel tracks: the front foot skates forward and the back foot skates backward, with the legs wide apart. Many skaters arch the back and open the arms. It is named after the German skater Ina Bauer.',
      'Beide voeten staan op het ijs op aparte, evenwijdige sporen: de voorste voet schaatst vooruit en de achterste voet achteruit, met de benen ver uit elkaar. Veel schaatsers maken een holle rug en openen de armen. De beweging is genoemd naar de Duitse schaatsster Ina Bauer.'
    ),
    difficulty: 2,
    trace: 'M6 24 C 22 10, 42 10, 58 20 M6 30 C 22 16, 42 16, 58 26',
    keywords: ['inabauer', 'ina bauer', 'layback ina bauer'],
    move: { kind: 'ina', feet: 'two', edges: l('Front foot on an inside or outside edge, back foot on the opposite track', 'Voorste voet op een binnen- of buitenkant, achterste voet op het andere spoor'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['spread-eagle', 'lunge', 'choreo-sequence']
  },
  {
    id: 'spread-eagle',
    category: 'move',
    name: l('Spread eagle', 'Spread eagle'),
    code: '',
    summary: l('Gliding on two feet with the heels toward each other and the toes turned out.', 'Glijden op twee voeten met de hielen naar elkaar toe en de tenen naar buiten.'),
    description: l(
      'The skater turns both feet out until the heels face each other and glides sideways on a curve, both blades on the same kind of edge. On outside edges the body leans into the circle; on inside edges it leans out.',
      'De schaatser draait beide voeten naar buiten tot de hielen naar elkaar wijzen en glijdt zijwaarts over een boog, met beide ijzers op dezelfde soort kant. Op buitenkanten leunt het lichaam de cirkel in, op binnenkanten naar buiten.'
    ),
    difficulty: 1,
    trace: 'M4 22 C 18 12, 28 12, 31 18 M60 22 C 46 12, 36 12, 33 18',
    keywords: ['eagle', 'spreadeagle'],
    move: { kind: 'eagle', feet: 'two', edges: l('Both outside or both inside', 'Beide buitenkant of beide binnenkant'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['ina-bauer', 'cantilever', 'choreo-sequence']
  },
  {
    id: 'spiral',
    category: 'move',
    name: l('Spiral', 'Spiraal'),
    code: '',
    summary: l('Gliding on one blade with the free leg stretched behind, above hip height.', 'Glijden op één ijzer met het vrije been naar achteren gestrekt, boven heuphoogte.'),
    description: l(
      'A long glide on one foot with the free leg lifted behind, higher than the hip, and the back arched. Spirals can be skated forward or backward on any edge; holding a steady edge and a high, still free leg is what makes one look good. They used to be a required element for women and are now found in choreographic sequences.',
      'Een lange glijfase op één voet met het vrije been achter omhoog, hoger dan de heup, en een holle rug. Spiralen kunnen voor- of achteruit op elke kant; een vaste kant en een hoog, stil vrij been maken een mooie spiraal. Vroeger waren ze verplicht voor vrouwen, nu zie je ze in choreografische series.'
    ),
    difficulty: 1,
    trace: 'M4 26 C 20 6, 44 6, 60 22',
    keywords: ['arabesque', 'spirals', 'spiraal'],
    move: { kind: 'spiral', feet: 'one', edges: l('Any edge, held steady', 'Elke kant, vast aangehouden'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['charlotte', 'biellmann', 'camel-spin']
  },
  {
    id: 'charlotte',
    category: 'move',
    name: l('Charlotte', 'Charlotte'),
    code: '',
    summary: l('A spiral with the upper body folded down to the skating leg and the free leg reaching almost straight up.', 'Een spiraal met het bovenlichaam omlaag gevouwen naar het standbeen en het vrije been bijna recht omhoog.'),
    description: l(
      'The skater bends forward from the hips until the upper body hangs close to the skating leg, while the free leg rises behind into an almost vertical split. It needs a lot of flexibility and a very steady edge.',
      'De schaatser buigt vanuit de heupen voorover tot het bovenlichaam dicht bij het standbeen hangt, terwijl het vrije been achter omhoog gaat in een bijna verticale spagaat. Daarvoor zijn veel lenigheid en een heel vaste kant nodig.'
    ),
    difficulty: 3,
    trace: 'M4 26 C 20 6, 44 6, 60 22',
    keywords: ['charlotte spiral', 'charlottespiraal'],
    move: { kind: 'charlotte', feet: 'one', edges: l('Any edge, held steady', 'Elke kant, vast aangehouden'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['spiral', 'biellmann']
  },
  {
    id: 'biellmann',
    category: 'move',
    name: l('Biellmann position', 'Biellmannpositie'),
    code: '',
    summary: l('The free blade pulled up from behind and held over the head, in a spiral or a spin.', 'Het vrije ijzer van achteren omhoog getrokken en boven het hoofd gehouden, in een spiraal of een pirouette.'),
    description: l(
      'The skater reaches back over the head, catches the free blade and pulls it up until the foot is above the head, making a teardrop shape. It is best known as the Biellmann spin, a variation of the layback spin, but is also held in spirals. It is named after the Swiss skater Denise Biellmann.',
      'De schaatser reikt over het hoofd naar achteren, pakt het vrije ijzer en trekt het omhoog tot de voet boven het hoofd is, in de vorm van een traan. Het bekendst is de biellmannpirouette, een variant van de laybackpirouette, maar de positie wordt ook in spiralen gehouden. Ze is genoemd naar de Zwitserse schaatsster Denise Biellmann.'
    ),
    difficulty: 3,
    trace: 'M4 26 C 20 6, 44 6, 60 22',
    keywords: ['biellmann spin', 'biellmann spiral', 'bielmann'],
    move: { kind: 'biellmann', feet: 'one', edges: l('Any edge', 'Elke kant'), where: l('Spins, spirals, shows', 'Pirouettes, spiralen, shows') },
    related: ['layback-spin', 'spiral', 'charlotte']
  },
  {
    id: 'hydroblade',
    category: 'move',
    name: l('Hydroblade', 'Hydroblade'),
    code: '',
    summary: l('A very deep edge with the body almost flat to the ice, often a hand on the ice.', 'Een heel diepe kant met het lichaam bijna plat boven het ijs, vaak met een hand op het ijs.'),
    description: l(
      'The skater sinks very low on a deeply bent skating knee and leans so far into the edge that the body is nearly parallel to the ice, with the free leg stretched out behind. A hand often touches the ice for balance. It is also called hydroblading.',
      'De schaatser zakt heel diep door de knie van het standbeen en leunt zo ver in de kant dat het lichaam bijna evenwijdig aan het ijs is, met het vrije been naar achteren gestrekt. Vaak raakt een hand het ijs voor evenwicht. Het heet ook hydroblading.'
    ),
    difficulty: 3,
    trace: 'M4 28 C 14 4, 50 4, 60 28',
    keywords: ['hydroblading', 'hydro'],
    move: { kind: 'hydro', feet: 'one', edges: l('Deep inside or outside', 'Diepe binnen- of buitenkant'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['spiral', 'cantilever', 'choreo-sequence']
  },
  {
    id: 'cantilever',
    category: 'move',
    name: l('Cantilever', 'Cantilever'),
    code: '',
    summary: l('Gliding on two feet with the knees bent forward and the body leaning far back, almost level with the ice.', 'Glijden op twee voeten met de knieën naar voren gebogen en het lichaam ver naar achteren, bijna evenwijdig aan het ijs.'),
    description: l(
      'Both knees bend forward while the body leans back from the knees until it is almost level with the ice, held up only by the legs. It needs strong legs and core and is mostly seen in shows and exhibitions.',
      'Beide knieën buigen naar voren terwijl het lichaam vanaf de knieën achterover leunt tot het bijna evenwijdig aan het ijs is, alleen gedragen door de benen. Het vraagt sterke benen en een sterke romp en je ziet het vooral in shows.'
    ),
    difficulty: 3,
    trace: 'M4 22 C 18 12, 28 12, 31 18 M60 22 C 46 12, 36 12, 33 18',
    keywords: ['canti'],
    move: { kind: 'canti', feet: 'two', edges: l('Deep edges on both feet', 'Diepe kanten op beide voeten'), where: l('Shows, exhibitions', 'Shows, gala’s') },
    related: ['spread-eagle', 'ina-bauer', 'hydroblade']
  },
  {
    id: 'shoot-the-duck',
    category: 'move',
    name: l('Shoot the duck', 'Shoot the duck'),
    code: '',
    summary: l('Sitting low on one bent leg with the other leg straight out in front.', 'Laag zitten op één gebogen been met het andere been recht naar voren.'),
    description: l(
      'The skater glides forward and sinks into a full sit on one leg, with the other leg stretched out in front just above the ice. It is the same position as a sit spin, but gliding in a straight line, and is often one of the first moves skaters learn.',
      'De schaatser glijdt vooruit en zakt helemaal door op één been, met het andere been net boven het ijs naar voren gestrekt. Het is dezelfde houding als bij een zitpirouette, maar dan rechtdoor glijdend, en vaak een van de eerste bewegingen die schaatsers leren.'
    ),
    difficulty: 1,
    trace: 'M4 28 C 14 4, 50 4, 60 28',
    keywords: ['duck', 'pistol', 'pistool'],
    move: { kind: 'duck', feet: 'one', edges: l('Flat or shallow edge', 'Vlak of ondiepe kant'), where: l('Learn-to-skate, shows', 'Schaatslessen, shows') },
    related: ['sit-spin', 'lunge']
  },
  {
    id: 'lunge',
    category: 'move',
    name: l('Lunge', 'Lunge'),
    code: '',
    summary: l('One knee bent deep, the other leg stretched back with its boot on the ice.', 'Eén knie diep gebogen, het andere been naar achteren gestrekt met de schoen op het ijs.'),
    description: l(
      'The skater glides forward on a deeply bent knee while the other leg stretches back with the top of the boot resting on the ice. It is a simple way to show a long, low edge and often ends a sequence.',
      'De schaatser glijdt vooruit op een diep gebogen knie terwijl het andere been naar achteren gestrekt is, met de bovenkant van de schoen op het ijs. Het is een eenvoudige manier om een lange, lage kant te laten zien en sluit vaak een serie af.'
    ),
    difficulty: 1,
    trace: 'M6 24 C 22 10, 42 10, 58 20 M6 30 C 22 16, 42 16, 58 26',
    keywords: ['lunges', 'uitval'],
    move: { kind: 'lunge', feet: 'two', edges: l('Skating foot on an outside edge or flat', 'Schaatsvoet op een buitenkant of vlak'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['ina-bauer', 'shoot-the-duck']
  },
  {
    id: 'split-jump',
    category: 'move',
    name: l('Split jump', 'Spagaatsprong'),
    code: '',
    summary: l('A half-revolution jump that opens into the splits at the top.', 'Een sprong van een halve omwenteling die bovenin opent tot een spagaat.'),
    description: l(
      'The skater takes off backward, turns half a revolution and opens the legs into a front split at the top of the jump, then lands forward. A stag jump is a variation with the front knee bent. It is not one of the listed jumps and has no value of its own.',
      'De schaatser zet achterwaarts af, draait een halve omwenteling en opent de benen bovenin de sprong tot een spagaat, en landt dan vooruit. Een stag jump is een variant met de voorste knie gebogen. Het is geen van de vaste sprongen en heeft geen eigen waarde.'
    ),
    difficulty: 2,
    trace: 'M4 26 C 12 22, 18 20, 22 19 M44 19 C 48 20, 54 22, 60 26',
    keywords: ['split', 'stag jump', 'spagaat'],
    move: { kind: 'split', feet: 'air', edges: l('Takes off backward, lands forward', 'Achterwaartse afzet, voorwaartse landing'), where: l('Choreographic sequences, shows', 'Choreografische series, shows') },
    related: ['butterfly', 'euler']
  },
  {
    id: 'butterfly',
    category: 'move',
    name: l('Butterfly', 'Butterfly'),
    code: '',
    summary: l('A jump with the body level in the air and the legs scissoring, often the way into a spin.', 'Een sprong met het lichaam horizontaal in de lucht en de benen in een schaarbeweging, vaak als ingang van een pirouette.'),
    description: l(
      'From a low, bent position the skater swings one leg up and around, lifting the body level with the ice while the legs scissor past each other, and lands on the other foot. A butterfly is often used to enter a flying camel or flying sit spin.',
      'Vanuit een lage, gebogen houding zwaait de schaatser één been omhoog en rond, tilt het lichaam horizontaal boven het ijs terwijl de benen langs elkaar scharen, en landt op de andere voet. Een butterfly wordt vaak gebruikt als ingang van een gesprongen camel- of zitpirouette.'
    ),
    difficulty: 2,
    trace: 'M4 26 C 12 22, 18 20, 22 19 M44 19 C 48 20, 54 22, 60 26',
    keywords: ['butterfly kick', 'butterfly jump'],
    move: { kind: 'butterfly', feet: 'air', edges: l('Off one foot, lands on the other', 'Afzet op de ene voet, landing op de andere'), where: l('Spin entries, shows', 'Ingangen van pirouettes, shows') },
    related: ['split-jump', 'camel-spin', 'sit-spin']
  },
  {
    id: 'backflip',
    category: 'move',
    name: l('Backflip', 'Achterwaartse salto'),
    code: '',
    summary: l('A backward somersault landed on one blade.', 'Een achterwaartse salto, geland op één ijzer.'),
    description: l(
      'The skater jumps up and turns head over heels backward, landing on one foot. For years it was an illegal element in competition; since 2024–25 the ISU no longer counts it as one, but it earns no points of its own. It is mostly seen in shows.',
      'De schaatser springt op en maakt een achterwaartse salto, met de landing op één voet. Jarenlang was het een verboden element in wedstrijden; sinds 2024–25 telt de ISU het niet meer als verboden, maar het levert zelf geen punten op. Je ziet het vooral in shows.'
    ),
    difficulty: 3,
    trace: 'M20 26 C 14 8, 30 2, 36 10 C 42 18, 36 26, 44 26',
    keywords: ['back flip', 'salto', 'somersault'],
    move: { kind: 'backflip', feet: 'air', edges: l('Off two feet or one, lands backward on one foot', 'Afzet op twee voeten of één, achterwaartse landing op één voet'), where: l('Shows, exhibitions', 'Shows, gala’s') },
    related: ['split-jump', 'butterfly']
  }
];

export const byId = (id: string) => ELEMENTS.find((e) => e.id === id);

/** Mirror an edge code like "LBO" for a clockwise skater ("RBO"). */
export function mirrorEdge(edge: string, cw: boolean): string {
  if (!cw) return edge;
  return (edge[0] === 'L' ? 'R' : 'L') + edge.slice(1);
}
