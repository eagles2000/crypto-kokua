// /api/block-weekly : a ready-to-read draft of The Weekly Block, built from this week's live numbers and headlines.
// Uses the editor's saved note if there is one, otherwise a summary written from the numbers.
const { getBlock } = require('../lib/block-data.js');
const { listOpen, getNote, send } = require('../lib/block-mail.js');

module.exports = async (req, res) => {
  try {
    let saved = null;
    try { if (listOpen()) saved = await getNote(); } catch (e) { saved = null; }
    const w = await getBlock({ note: saved });
    return send(res, 200, { updated: new Date().toISOString(), draft: w.draft, note: w.note, autoNote: w.autoNote, noteSource: saved ? 'saved' : 'auto', sources: w.sources }, 300);
  } catch (e) {
    return send(res, 502, { error: 'Could not build the draft', detail: String(e.message || e) });
  }
};
