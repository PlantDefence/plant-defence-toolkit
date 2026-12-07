// Example answers for a fictional site, to try the scoring and the report. Invented content only.
const EXAMPLE_ANSWERS = {
  '1.1.1': { a: 'yes', c: 'older' }, '1.2.2': { a: 'yes' }, '1.2.3': { a: 'partly' },
  '1.3.2': { a: 'yes', c: 'recent', e: 'OT risk assessment rev 2, approved by the executive committee, May 2026' },
  '1.3.3': { a: 'partly' }, '1.3.4': { a: 'no' }, '1.3.5': { a: 'yes', c: 'older' },
  '1.4.1': { a: 'yes', c: 'recent' }, '1.4.3': { a: 'partly' },
  '1.5.2': { a: 'partly' }, '1.5.4': { a: 'no' }, '1.5.5': { a: 'yes', c: 'never' },
  '2.1.2': { a: 'yes', c: 'attendance' }, '2.1.4': { a: 'no' }, '2.2.1': { a: 'partly' },
  '3.1.1': { a: 'yes', c: 'older', e: 'Asset register in the engineering database, 2024' }, '3.1.2': { a: 'partly' },
  '3.1.3': { a: 'yes' }, '3.1.4': { a: 'partly' }, '3.1.5': { a: 'no' },
  '3.2.1': { a: 'yes', c: 'never' }, '3.2.3': { a: 'partly' }, '3.2.4': { a: 'yes', c: 'some' }, '3.2.6': { a: 'yes' },
  '3.3.1': { a: 'yes', c: 'older' }, '3.3.2': { a: 'partly' }, '3.3.3': { a: 'no' }, '3.3.4': { a: 'no' },
  '3.4.1': { a: 'partly' },
  '3.5.1': { a: 'yes' }, '3.5.2': { a: 'yes' }, '3.5.3': { a: 'yes', c: 'always', e: 'Media scanning station at the control building entrance' },
  '4.1.1': { a: 'partly' }, '4.1.2': { a: 'yes' }, '4.1.3': { a: 'yes', c: 'adhoc' }, '4.1.4': { a: 'no' },
  '4.2.1': { a: 'yes', c: 'older' }, '4.2.3': { a: 'yes' }, '4.2.4': { a: 'partly' }, '4.2.5': { a: 'yes', c: 'no' },
  '4.2.6': { a: 'no' }, '4.2.7': { a: 'no' },
  '5.1.1': { a: 'yes', c: 'some' }, '5.1.2': { a: 'partly' }, '5.1.3': { a: 'yes', c: 'standing' },
  '5.2.1': { a: 'na' },
  '6.1': { a: 'yes', c: 'yes', e: 'Firewall and DMZ between the corporate and control networks, rules reviewed in 2026' },
  '6.2': { a: 'partly' }, '6.3': { a: 'yes', c: 'older' }, '6.4': { a: 'yes', c: 'no' },
  '6.5': { a: 'yes', c: 'dk' }, '6.6': { a: 'no' },
  '7.1': { a: 'partly' }, '7.3': { a: 'yes', c: 'recent' }, '7.4': { a: 'yes' }
};

function loadExampleAnswers() {
  if (Object.keys(State.answers).length && !confirmAction('Replace the current answers with the example answers?')) return;
  State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS));
  markChanged();
  renderAll();
  setRowState('demo', true, '✓ Example answers loaded · fictional site');
  toast('ok', 'Loaded the example answers');
}
