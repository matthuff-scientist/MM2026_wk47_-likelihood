(function () {
  'use strict';
  var BOUND_DATASOURCE_ID = "federated.0x2tvk507fll1o1fpdqd60271qxh";

  function fail(msg) {
    var f = document.querySelector('footer');
    if (f) { f.textContent = 'Live query unavailable: ' + msg; }
  }

  tableau.extensions.initializeAsync().then(function () {
    return tableau.extensions.workbook.getAllDataSourcesAsync();
  }).then(function (list) {
    var ds = list.filter(function (d) { return d.id === BOUND_DATASOURCE_ID; })[0] || list[0];
    if (!ds) { throw new Error('no data source found'); }
    return ds.queryAsync({ fields: [
      { fieldCaption: 'Term1', fieldAlias: 'term1' }, { fieldCaption: 'Term2', fieldAlias: 'term2' },
      { fieldCaption: 'Selected', fieldAlias: 'selected' },
      { fieldCaption: 'Pair Id', function: 'COUNT', fieldAlias: 'n' }
    ] });
  }).then(function (res) {
    MM.render(res.data);
  }).catch(function (e) { fail((e && (e.message || e.errorCode)) || String(e)); });
})();
