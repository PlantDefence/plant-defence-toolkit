// Example answers for a fictional site, to try the scoring and the report. Invented content only.
const EXAMPLE_ANSWERS = {
  '1-1-1': { a: 'yes' }, '1-1-3': { a: 'yes', c: 'older' },
  '1-2-1-1': { a: 'yes', c: 'draft' }, '1-2-1-2': { a: 'yes' },
  '1-3-1-2': { a: 'yes', c: 'recent', e: 'OT risk assessment rev 3, approved March 2026' },
  '1-3-1-4': { a: 'yes', c: 'nca', e: 'Facility level identification, signed by the Authorizing Official' },
  '1-3-1-5': { a: 'no' }, '1-3-1-6': { a: 'yes', c: 'some' },
  '1-4-1-1': { a: 'partly' }, '1-4-1-2': { a: 'yes', c: 'no' },
  '1-5-1': { a: 'yes' }, '1-5-3-2': { a: 'partly' }, '1-5-3-5': { a: 'no' },
  '1-6-1': { a: 'yes', c: 'recent' }, '1-6-2': { a: 'no' }, 'REV': { a: 'yes', c: 'some' },
  '1-7-1': { a: 'yes', c: 'staff' },
  '1-8-1': { a: 'yes' }, '1-8-2-1': { a: 'partly' }, '1-8-2-2': { a: 'no' },
  '2-1-1-1': { a: 'yes', c: 'older', e: 'Asset register in the engineering database, 2024' }, '2-1-1-2': { a: 'partly' }, '2-1-1-4': { a: 'partly' },
  '2-2-1-1': { a: 'yes' }, '2-2-1-2': { a: 'partly' }, '2-2-1-3': { a: 'yes', c: 'some' }, '2-2-1-4': { a: 'yes' }, '2-2-1-6': { a: 'no' },
  '2-2-1-7': { a: 'yes', c: 'all', e: 'Remote access gateway with MFA and session recording, 2026' }, '2-2-1-10': { a: 'yes', c: 'recent' },
  '2-3-1-1': { a: 'yes' }, '2-3-1-2': { a: 'yes', c: 'older' }, '2-3-1-4': { a: 'partly' }, '2-3-1-5': { a: 'yes', c: 'set' },
  '2-3-1-7': { a: 'yes' }, '2-3-1-8': { a: 'yes', c: 'kiosk' }, '2-3-1-9': { a: 'yes' }, '2-3-1-11': { a: 'no' }, '2-3-1-13': { a: 'partly' },
  '2-4-1-1': { a: 'yes', c: 'none', e: 'Firewall and DMZ between the corporate and control networks, rules reviewed in 2026' },
  '2-4-1-2': { a: 'partly' }, '2-4-1-3': { a: 'yes' }, '2-4-1-4': { a: 'na' }, '2-4-1-6': { a: 'partly' }, '2-4-1-7': { a: 'yes' },
  '2-4-1-9': { a: 'yes' }, '2-4-1-15': { a: 'yes' }, '2-4-1-16': { a: 'yes', c: 'older' },
  '2-5-1-1': { a: 'partly' }, '2-5-1-4': { a: 'no' },
  '2-6-1-1': { a: 'partly' }, '2-6-1-2': { a: 'no' }, '2-6-1-4': { a: 'yes' },
  '2-7-1': { a: 'partly' },
  '2-8-1-1': { a: 'yes', c: 'never' }, '2-8-1-3': { a: 'yes' },
  '2-9-1-1': { a: 'yes', c: '6m', e: 'OT vulnerability assessment report, September 2026' }, '2-9-1-2': { a: 'partly' },
  '2-10-1-3': { a: 'yes', c: '12m' }, '2-10-1-1': { a: 'no' },
  '2-11-1-1': { a: 'partly' }, '2-11-1-7': { a: 'yes', c: 'adhoc' }, '2-11-1-3': { a: 'no' }, '2-11-1-5': { a: 'no' }, '2-11-1-6': { a: 'yes' },
  '2-12-1-1': { a: 'yes' }, '2-12-1-2': { a: 'partly' }, '2-12-1-6': { a: 'no' }, '2-12-1-7': { a: 'yes', c: 'older' },
  '2-12-1-5': { a: 'partly' }, '2-12-1-8': { a: 'no' },
  '2-13-1-1': { a: 'yes' }, '2-13-1-3': { a: 'yes' }, '2-13-1-8': { a: 'partly' }, '2-13-1-2': { a: 'yes' }, '2-13-1-5': { a: 'yes' }, '2-13-1-9': { a: 'no' },
  '3-1-1-1': { a: 'yes' }, '3-1-1-3': { a: 'partly' }, '3-1-1-2': { a: 'yes' }, '3-1-1-6': { a: 'yes', c: 'recent' },
  '4-1-1-1': { a: 'yes', c: 'some' }, '4-1-1-2': { a: 'partly' }, '4-1-1-4': { a: 'no' }
};

function loadExampleAnswers() {
  if (Object.keys(State.answers).length && !confirmAction('Replace the current answers with the example answers?')) return;
  State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS));
  markChanged();
  renderAll();
  setRowState('demo', true, '✓ Example answers loaded · fictional site');
  toast('ok', 'Loaded the example answers');
}
