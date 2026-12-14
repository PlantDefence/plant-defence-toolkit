// Example answers for a fictional site, to try the scoring and the report. Invented content only.
const EXAMPLE_ANSWERS = {
  '1.1': { a: 'yes', c: 'older', e: 'OT security standard rev 1, approved 2023' }, '1.2': { a: 'yes' }, '1.3': { a: 'yes', c: 'some' }, '1.4': { a: 'partly' },
  '2.1': { a: 'yes', c: 'outdated', e: 'OT risk assessment, Unit 2 and Unit 3, March 2025' }, '2.2': { a: 'no' }, '2.3': { a: 'partly' },
  '3.1': { a: 'yes', c: 'recent', e: 'Asset register in the engineering database, checked during the spring shutdown' }, '3.2': { a: 'partly' }, '3.3': { a: 'yes' }, '3.4': { a: 'no' },
  '4.1': { a: 'yes', c: 'none', e: 'Firewall pair and DMZ between the office and control networks' }, '4.2': { a: 'partly' }, '4.3': { a: 'yes', c: 'older' },
  '4.4': { a: 'yes' }, '4.5': { a: 'yes', c: 'never' },
  '5.1': { a: 'yes', c: 'yes', e: 'Jump server in the DMZ, supplier modem removed in 2025' }, '5.2': { a: 'yes', c: 'most' }, '5.3': { a: 'partly' }, '5.4': { a: 'no' },
  '6.1': { a: 'partly' }, '6.2': { a: 'partly' }, '6.3': { a: 'no' }, '6.4': { a: 'yes', c: 'older' },
  '7.1': { a: 'yes', c: 'notchecked' }, '7.2': { a: 'yes' }, '7.3': { a: 'yes' }, '7.4': { a: 'no' },
  '8.1': { a: 'yes', c: 'adhoc' }, '8.2': { a: 'partly' }, '8.3': { a: 'no' }, '8.4': { a: 'partly' },
  '9.1': { a: 'yes', c: 'current' }, '9.2': { a: 'yes', c: 'mostly' }, '9.3': { a: 'partly' },
  '10.1': { a: 'partly' }, '10.2': { a: 'no' }, '10.3': { a: 'no' }, '10.4': { a: 'yes' },
  '11.1': { a: 'yes', e: 'OT incident response plan, issue 2' }, '11.2': { a: 'yes', c: 'recent', e: 'Tabletop exercise with operations and the DCS supplier, October 2026' }, '11.3': { a: 'partly' }, '11.4': { a: 'no' },
  '12.1': { a: 'yes', c: 'some' }, '12.2': { a: 'partly' }, '12.3': { a: 'no' },
  '13.1': { a: 'yes', c: 'some' }, '13.2': { a: 'yes', c: 'recent' }, '13.3': { a: 'yes', c: 'never' }, '13.4': { a: 'partly' }
};

function loadExampleAnswers() {
  if (Object.keys(State.answers).length && !confirmAction('Replace the current answers with the example answers?')) return;
  State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS));
  markChanged();
  renderAll();
  setRowState('demo', true, '✓ Example answers loaded · fictional site');
  toast('ok', 'Loaded the example answers');
}
