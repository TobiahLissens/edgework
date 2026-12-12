import { Link } from 'react-router-dom';
import { useT, type L } from '../i18n';
import { ELEMENTS } from '../data/elements';
import { elementPath } from '../lib/paths';
import { baseValue, jumpCode, JUMPS, LEVELS, SOV_SEASON, SOV_SOURCE, type EdgeCall, type Jump, type RotationCall } from '../lib/sov';

const l = (en: string, nl: string): L => ({ en, nl });
const v = (code: string) => {
  const b = baseValue(code);
  return b === undefined ? '–' : b.toFixed(2);
};
const byCode = (code: string) => ELEMENTS.find((e) => e.code === code);

const JUMP_NAME: Record<Jump | 'Eu', L> = {
  T: l('Toe loop', 'Toeloop'),
  S: l('Salchow', 'Salchow'),
  Lo: l('Loop', 'Loop'),
  F: l('Flip', 'Flip'),
  Lz: l('Lutz', 'Lutz'),
  A: l('Axel', 'Axel'),
  Eu: l('Euler', 'Euler')
};
const POS: { pos: string; en: string; nl: string; el: string }[] = [
  { pos: 'U', en: 'upright', nl: 'rechtop', el: 'USp' },
  { pos: 'S', en: 'sit', nl: 'zit', el: 'SSp' },
  { pos: 'C', en: 'camel', nl: 'camel', el: 'CSp' },
  { pos: 'L', en: 'layback', nl: 'layback', el: 'LSp' },
  { pos: 'Co', en: 'combination', nl: 'combinatie', el: 'CoSp' }
];
const PREFIX = [
  { p: '', en: '', nl: '' },
  { p: 'C', en: 'change-foot ', nl: ', met voetwissel' },
  { p: 'F', en: 'flying ', nl: ', gesprongen' },
  { p: 'FC', en: 'flying change-foot ', nl: ', gesprongen met voetwissel' }
];

/** Every spin code in the Scale of Values, with a name in both languages. */
function spinRows() {
  const rows: { code: string; name: L; el: string }[] = [];
  for (const pos of POS) {
    for (const pre of PREFIX) {
      const code = pre.p + pos.pos + 'Sp';
      if (!LEVELS.some((lv) => baseValue(code + lv) !== undefined)) continue;
      const en = (pre.en + pos.en + ' spin');
      rows.push({ code, el: pos.el, name: l(en[0].toUpperCase() + en.slice(1), pos.nl[0].toUpperCase() + pos.nl.slice(1) + 'pirouette' + pre.nl) });
    }
  }
  return rows;
}

function ElLink({ code, children }: { code: string; children: React.ReactNode }) {
  const { to } = useT();
  const el = byCode(code);
  return el ? <Link to={to(elementPath(el))}>{children}</Link> : <>{children}</>;
}

export function ScaleOfValues() {
  const { tl, to } = useT();
  const calls: { label: L; edge: EdgeCall; rot: RotationCall }[] = [
    { label: l('Clean', 'Zuiver'), edge: '', rot: '' },
    { label: l('q (on the quarter)', 'q (op het kwart)'), edge: '', rot: 'q' },
    { label: l('< under-rotated', '< onderroteerd'), edge: '', rot: '<' },
    { label: l('<< downgraded', '<< gedowngraded'), edge: '', rot: '<<' },
    { label: l('e wrong edge', 'e verkeerde kant'), edge: 'e', rot: '' }
  ];
  return (
    <div className="wrap page ref">
      <div className="el-head">
        <span className="kicker">{tl(l('Reference', 'Naslag'))}</span>
        <h1 className="hero-title">{tl(l('Scale of Values ', 'Scale of Values '))}<em>{SOV_SEASON}</em></h1>
        <p className="lede">
          {tl(l(
            'The base value of every figure skating jump, spin and sequence in singles, from the ISU Scale of Values. Each grade of execution (GOE) from −5 to +5 adds or takes away 10% of the base value.',
            'De basiswaarde van elke sprong, pirouette en serie in het enkelrijden, uit de ISU Scale of Values. Elke uitvoeringsgraad (GOE) van −5 tot +5 telt 10% van de basiswaarde op of trekt die af.'
          ))}
        </p>
        <p className="small muted">{SOV_SOURCE}</p>
      </div>

      <section className="stack">
        <h2 className="h2" id="jumps">{tl(l('Jumps', 'Sprongen'))}</h2>
        <div className="scroll-x">
          <table className="tt ref-table">
            <caption className="sr-only">{tl(l('Base value of each jump by number of revolutions', 'Basiswaarde van elke sprong per aantal omwentelingen'))}</caption>
            <thead><tr><th scope="col">{tl(l('Jump', 'Sprong'))}</th>{[1, 2, 3, 4].map((r) => <th key={r} scope="col" className="num">{tl([l('Single', 'Enkel'), l('Double', 'Dubbel'), l('Triple', 'Driedubbel'), l('Quad', 'Viervoudig')][r - 1])}</th>)}</tr></thead>
            <tbody>
              {JUMPS.map((j) => (
                <tr key={j}>
                  <th scope="row"><ElLink code={j}>{tl(JUMP_NAME[j])}</ElLink> <span className="muted">{j}</span></th>
                  {[1, 2, 3, 4].map((r) => <td key={r} className="num"><span className="ref-code">{jumpCode(r, j)}</span> {v(jumpCode(r, j))}</td>)}
                </tr>
              ))}
              <tr>
                <th scope="row"><ElLink code="Eu">{tl(JUMP_NAME.Eu)}</ElLink> <span className="muted">Eu</span></th>
                <td className="num" colSpan={4}>{v('Eu')} <span className="small muted">{tl(l('only in a jump sequence or combination', 'alleen in een sprongcombinatie'))}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <h3 className="h3">{tl(l('Triple jumps with calls', 'Driedubbele sprongen met calls'))}</h3>
        <p className="small muted">{tl(l('What a technical panel call does to the base value of a triple jump. An edge call (e) applies to the flip and the Lutz.', 'Wat een call van het technisch panel doet met de basiswaarde van een driedubbele sprong. Een kantcall (e) geldt voor de flip en de Lutz.'))}</p>
        <div className="scroll-x">
          <table className="tt ref-table">
            <thead><tr><th scope="col">{tl(l('Jump', 'Sprong'))}</th>{calls.map((c) => <th key={c.label.en} scope="col" className="num">{tl(c.label)}</th>)}</tr></thead>
            <tbody>
              {JUMPS.map((j) => (
                <tr key={j}>
                  <th scope="row">{tl(JUMP_NAME[j])}</th>
                  {calls.map((c) => {
                    const edgeJump = j === 'F' || j === 'Lz';
                    if (c.edge && !edgeJump) return <td key={c.label.en} className="num muted">–</td>;
                    const code = jumpCode(3, j, c.edge, c.rot);
                    return <td key={c.label.en} className="num"><span className="ref-code">{code}</span> {v(code)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="stack">
        <h2 className="h2" id="spins">{tl(l('Spins', 'Pirouettes'))}</h2>
        <div className="scroll-x">
          <table className="tt ref-table">
            <thead><tr><th scope="col">{tl(l('Spin', 'Pirouette'))}</th>{LEVELS.map((lv) => <th key={lv} scope="col" className="num">{lv === 'B' ? tl(l('Base', 'Basis')) : tl(l('Level ', 'Niveau ')) + lv}</th>)}</tr></thead>
            <tbody>
              {spinRows().map((r) => (
                <tr key={r.code}>
                  <th scope="row"><ElLink code={r.el}>{tl(r.name)}</ElLink> <span className="muted">{r.code}</span></th>
                  {LEVELS.map((lv) => <td key={lv} className="num">{v(r.code + lv)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="stack">
        <h2 className="h2" id="sequences">{tl(l('Sequences', 'Series'))}</h2>
        <div className="scroll-x">
          <table className="tt ref-table">
            <thead><tr><th scope="col">{tl(l('Sequence', 'Serie'))}</th>{LEVELS.map((lv) => <th key={lv} scope="col" className="num">{lv === 'B' ? tl(l('Base', 'Basis')) : tl(l('Level ', 'Niveau ')) + lv}</th>)}</tr></thead>
            <tbody>
              <tr>
                <th scope="row"><ElLink code="StSq">{tl(l('Step sequence', 'Stappenserie'))}</ElLink> <span className="muted">StSq</span></th>
                {LEVELS.map((lv) => <td key={lv} className="num">{v('StSq' + lv)}</td>)}
              </tr>
              <tr>
                <th scope="row"><ElLink code="ChSq">{tl(l('Choreographic sequence', 'Choreografische serie'))}</ElLink> <span className="muted">ChSq1</span></th>
                <td className="num" colSpan={5}>{v('ChSq1')} <span className="small muted">{tl(l('one fixed value, no levels', 'één vaste waarde, geen niveaus'))}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="panel">
        <h2 className="h2">{tl(l('Work out a program', 'Reken een programma uit'))}</h2>
        <p className="muted">{tl(l('Add elements and GOE in My programs to see the technical score, with the jump bonus and a rules check.', 'Voeg elementen en GOE toe in Mijn programma\'s om de technische score te zien, met de sprongbonus en een regelcontrole.'))}</p>
        <div className="row">
          <Link className="btn" to={to('/programs/')}>{tl(l('Open My programs', 'Open Mijn programma\'s'))}</Link>
          <Link className="btn ghost" to={to('/codes/')}>{tl(l('What the codes mean', 'Wat de codes betekenen'))}</Link>
        </div>
      </div>
    </div>
  );
}

export const CODE_ROWS: { code: string; name: L; el?: string }[] = [
  ...(['T', 'S', 'Lo', 'F', 'Lz', 'A', 'Eu'] as const).map((j) => ({ code: j, name: JUMP_NAME[j], el: j })),
  { code: 'USp', name: l('Upright spin', 'Rechtopstaande pirouette'), el: 'USp' },
  { code: 'SSp', name: l('Sit spin', 'Zitpirouette'), el: 'SSp' },
  { code: 'CSp', name: l('Camel spin', 'Camelpirouette'), el: 'CSp' },
  { code: 'LSp', name: l('Layback spin', 'Laybackpirouette'), el: 'LSp' },
  { code: 'CoSp', name: l('Spin combination', 'Pirouettecombinatie'), el: 'CoSp' },
  { code: 'StSq', name: l('Step sequence', 'Stappenserie'), el: 'StSq' },
  { code: 'ChSq', name: l('Choreographic sequence', 'Choreografische serie'), el: 'ChSq' }
];

export function Codes() {
  const { t, tl, to } = useT();
  const parts: { p: string; d: L }[] = [
    { p: 'F', d: l('Flying entry: the spin starts with a jump.', 'Gesprongen ingang: de pirouette begint met een sprong.') },
    { p: 'C', d: l('Change of foot during the spin (before the position letter).', 'Voetwissel tijdens de pirouette (vóór de positieletter).') },
    { p: 'U / S / C / L', d: l('Position: upright, sit, camel or layback.', 'Positie: rechtop, zit, camel of layback.') },
    { p: 'Co', d: l('Combination: more than one position.', 'Combinatie: meer dan één positie.') },
    { p: 'Sp', d: l('Spin.', 'Pirouette.') },
    { p: 'B, 1–4', d: l('Level, from base to level 4.', 'Niveau, van basis tot niveau 4.') }
  ];
  const calls = ['q', '<', '<<', 'e', '!'] as const;
  return (
    <div className="wrap page ref">
      <div className="el-head">
        <span className="kicker">{tl(l('Reference', 'Naslag'))}</span>
        <h1 className="hero-title">{tl(l('Figure skating ', 'Afkortingen bij het '))}<em>{tl(l('abbreviations', 'kunstschaatsen'))}</em></h1>
        <p className="lede">{tl(l('What codes like 3Lz+3T, FCCoSp4 and 3F< mean on a protocol: jumps, spins, sequences, levels and the calls of the technical panel.', 'Wat codes als 3Lz+3T, FCCoSp4 en 3F< betekenen op een protocol: sprongen, pirouettes, series, niveaus en de calls van het technisch panel.'))}</p>
      </div>

      <section className="stack">
        <h2 className="h2">{tl(l('Elements', 'Elementen'))}</h2>
        <div className="scroll-x">
          <table className="tt ref-table">
            <thead><tr><th scope="col">{tl(l('Code', 'Code'))}</th><th scope="col">{tl(l('Element', 'Element'))}</th></tr></thead>
            <tbody>
              {CODE_ROWS.map((r) => (
                <tr key={r.code}><th scope="row" className="ref-code big">{r.code}</th><td>{r.el ? <ElLink code={r.el}>{tl(r.name)}</ElLink> : tl(r.name)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="stack">
        <h2 className="h2">{tl(l('Reading a jump code', 'Een sprongcode lezen'))}</h2>
        <ul className="list">
          <li><span className="dot" aria-hidden="true">1</span><span>{tl(l('The number is the revolutions in the air: 3Lz is a triple Lutz.', 'Het getal is het aantal omwentelingen in de lucht: 3Lz is een driedubbele Lutz.'))}</span></li>
          <li><span className="dot" aria-hidden="true">2</span><span>{tl(l('A plus joins jumps into a combination: 3Lz+3T is a triple Lutz followed by a triple toe loop.', 'Een plus maakt een combinatie: 3Lz+3T is een driedubbele Lutz gevolgd door een driedubbele toeloop.'))}</span></li>
          <li><span className="dot" aria-hidden="true">3</span><span>{tl(l('Marks after a jump are calls of the technical panel (below).', 'Tekens na een sprong zijn calls van het technisch panel (hieronder).'))}</span></li>
        </ul>
      </section>

      <section className="stack">
        <h2 className="h2">{tl(l('Reading a spin code', 'Een pirouettecode lezen'))}</h2>
        <p className="muted">{tl(l('FCCoSp4 = flying (F), change of foot (C), combination (Co), spin (Sp), level 4.', 'FCCoSp4 = gesprongen (F), voetwissel (C), combinatie (Co), pirouette (Sp), niveau 4.'))}</p>
        <div className="scroll-x">
          <table className="tt ref-table">
            <tbody>
              {parts.map((p) => <tr key={p.p}><th scope="row" className="ref-code big">{p.p}</th><td>{tl(p.d)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="stack">
        <h2 className="h2">{tl(l('Calls on jumps', 'Calls bij sprongen'))}</h2>
        <div className="scroll-x">
          <table className="tt ref-table">
            <tbody>
              {calls.map((c) => (
                <tr key={c}>
                  <th scope="row" className="ref-code big">{c}</th>
                  <td><b>{t(('call.' + c) as 'call.q')}</b>: {t(('call.' + c + '.body') as 'call.q.body')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="panel">
        <h2 className="h2">{tl(l('What each element is worth', 'Wat elk element waard is'))}</h2>
        <div className="row">
          <Link className="btn" to={to('/scale-of-values/')}>{tl(l('Scale of Values', 'Scale of Values'))}</Link>
          <Link className="btn ghost" to={to('/games/')}>{tl(l('Practise the codes in a quiz', 'Oefen de codes in een quiz'))}</Link>
        </div>
      </div>
    </div>
  );
}
