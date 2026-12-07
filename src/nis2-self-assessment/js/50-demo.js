// Example answers for a fictional site, to try the scoring and the report. Invented content only.
const EXAMPLE_ANSWERS = {
  '1.1': { a: 'yes', e: 'Legal assessment, essential entity, June 2026' }, '1.2': { a: 'yes' },
  '2.1': { a: 'yes', c: 'older' }, '2.2': { a: 'partly' }, '2.3': { a: 'yes' },
  '3.1': { a: 'yes', c: 'some' }, '3.2': { a: 'partly' },
  '4.1': { a: 'yes', c: 'recent', e: 'OT risk assessment v3, March 2026' }, '4.2': { a: 'no' },
  '4.3': { a: 'yes', c: 'older', e: 'Zone and conduit diagram rev B, 2024' }, '4.4': { a: 'partly' },
  '5.1': { a: 'partly' }, '5.2': { a: 'no' }, '5.3': { a: 'yes', c: 'never' },
  '6.1': { a: 'partly' }, '6.2': { a: 'no' }, '6.3': { a: 'yes', c: 'older', e: 'Restore test record, unit 2 PLC, March 2024' },
  '7.1': { a: 'partly' }, '7.2': { a: 'yes', c: 'standing' }, '7.3': { a: 'no' }, '7.4': { a: 'partly' },
  '8.1': { a: 'yes' }, '8.2': { a: 'yes', c: 'named', e: 'Advisory log kept by the OT engineering team' }, '8.3': { a: 'partly' },
  '9.1': { a: 'yes', c: 'self' }, '9.2': { a: 'partly' }, '9.3': { a: 'no' },
  '10.1': { a: 'yes', c: 'some' }, '10.2': { a: 'yes', c: 'always', e: 'USB scanning station in the control building' }, '10.3': { a: 'partly' },
  '11.1': { a: 'yes' }, '11.2': { a: 'no' },
  '12.1': { a: 'yes', c: 'older' }, '12.2': { a: 'partly' }, '12.3': { a: 'partly' }, '12.4': { a: 'yes' },
  '13.1': { a: 'yes', c: 'some' }, '13.2': { a: 'no' }, '13.3': { a: 'partly' },
  '14.1': { a: 'no' }, '14.2': { a: 'partly' }, '14.3': { a: 'yes', c: 'never' }, '14.4': { a: 'na' },
  '15.1': { a: 'partly' }, '15.2': { a: 'yes' }
};

function loadExampleAnswers() {
  if (Object.keys(State.answers).length && !confirmAction('Replace the current answers with the example answers?')) return;
  State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS));
  markChanged();
  renderAll();
  setRowState('demo', true, '✓ Example answers loaded · fictional site');
  toast('ok', 'Loaded the example answers');
}
