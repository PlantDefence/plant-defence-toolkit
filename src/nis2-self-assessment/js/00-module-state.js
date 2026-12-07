// Plant Defence Toolkit: NIS2 Self-Assessment. Version, website and page state.
const APP_VERSION = '1.0';
// Shown in the top bar and the Help for questions and ideas. Leave empty to hide those blocks.
const PD_WEBSITE = 'https://plantdefence.net';

const State = {
  answers: {},
  collapsed: {},
  keepLocal: false,
  dirty: false,
  config: { reportClassification: '' },
  report: { site: '', org: '', reviewer: '' },
  scope: { entityType: '', memberState: '', sector: '' },
};
