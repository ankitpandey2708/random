// Set this to your deployed web app URL (must end with /exec)
var WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxkWdcE-FlS64GwMdTK4qzu5ppXmlpMY39vnH8cIyH3aikRLkWXm9qvWOJH0LvIh1gx/exec';

function doGet(e) {
  try {
    var spreadsheetId = null; // bound script -> null
    var ss = spreadsheetId ? SpreadsheetApp.openById(spreadsheetId) : SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss ? ss.getSheetByName("Sheet1") : null;
    if (!sheet) return errorPage("ERROR: Sheet1 not found");

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return HtmlService.createHtmlOutput(renderHtml([], null, null, "No data rows available"))
                        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    var range = sheet.getRange(2, 1, lastRow - 1, 2);
    var values = range.getValues();
    var richTextValues = [], formulas = [];
    try { richTextValues = range.getRichTextValues(); } catch (ignore) {}
    try { formulas = range.getFormulas(); } catch (ignore) {}

    var rows = [], categorySet = {};
    for (var i = 0; i < values.length; i++) {
      var cat = values[i][0], raw = values[i][1];
      if (cat !== null && String(cat).trim() !== "") categorySet[String(cat).trim()] = true;
      if ((cat === "" || cat === null) && (raw === "" || raw === null)) continue;

      var extracted = "";

      // Try rich text link
      try {
        if (richTextValues && richTextValues[i] && richTextValues[i][1]) {
          var rt = richTextValues[i][1];
          if (rt && typeof rt.getLinkUrl === "function") {
            var link = rt.getLinkUrl();
            if (link) extracted = String(link);
          }
        }
      } catch (ignore) {}

      // Parse HYPERLINK() formula
      if (!extracted) {
        try {
          var formula = (formulas && formulas[i]) ? formulas[i][1] : null;
          if (formula && formula.toUpperCase().indexOf("HYPERLINK(") !== -1) {
            var m = formula.match(/HYPERLINK\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/i);
            if (m && m[1]) {
              var s = m[1];
              if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1);
              s = s.replace(/\\"/g, '"').replace(/\\'/g, "'");
              extracted = String(s);
            }
          }
        } catch (ignore) {}
      }

      // Extract from text (http(s) or www.)
      if (!extracted) {
        try {
          var txt = raw === null ? "" : String(raw);
          var m2 = txt.match(/https?:\/\/[^\s"'<>()]+/i);
          if (m2 && m2[0]) extracted = m2[0];
          else {
            var m3 = txt.match(/\bwww\.[^\s"'<>()]+/i);
            if (m3 && m3[0]) extracted = "http://" + m3[0];
          }
        } catch (ignore) {}
      }

      // Fallback to displayed text
      if (!extracted) extracted = raw === null ? "" : String(raw).trim();
      if (!extracted || String(extracted).trim() === "") continue;

      rows.push({
        sheetRow: i + 2,
        category: (cat === null ? "" : String(cat)),
        url: String(extracted)
      });
    }

    var categories = Object.keys(categorySet || {}).sort(function(a, b) {
      var A = a.toLowerCase(), B = b.toLowerCase();
      return A < B ? -1 : (A > B ? 1 : 0);
    });

    // JSON endpoint for fast fetch
    if (e.parameter && e.parameter.format && e.parameter.format.toLowerCase() === 'json') {
      var requestedCategory = e.parameter.category ? String(e.parameter.category).toLowerCase() : null;
      var filtered = rows;
      if (requestedCategory) {
        filtered = rows.filter(function(r) { return String(r.category).toLowerCase() === requestedCategory; });
      }
      if (!filtered || filtered.length === 0) {
        return ContentService.createTextOutput(JSON.stringify({ ok: false, message: "No matching rows", categories: categories }))
                             .setMimeType(ContentService.MimeType.JSON);
      }
      var idx = Math.floor(Math.random() * filtered.length);
      var chosen = filtered[idx];
      return ContentService.createTextOutput(JSON.stringify({ ok: true, chosen: chosen, categories: categories }))
                           .setMimeType(ContentService.MimeType.JSON);
    }

    // Regular HTML render
    var params = e.parameter || {};
    var requestedCategory = params.category ? String(params.category).toLowerCase() : null;

    if (requestedCategory) {
      rows = rows.filter(function(r) { return String(r.category).toLowerCase() === requestedCategory; });
    }

    if (rows.length === 0) {
      return HtmlService.createHtmlOutput(renderHtml(categories, requestedCategory, null, "No matching rows"))
                        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    var idx = Math.floor(Math.random() * rows.length);
    var chosen = rows[idx];
    var chosenCatLower = String(chosen.category).toLowerCase();
    var selectedCategoryForDropdown = requestedCategory || chosenCatLower;

    return HtmlService.createHtmlOutput(
      renderHtml(categories, selectedCategoryForDropdown, chosen, null)
    ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  } catch (err) {
    return errorPage("ERROR: " + (err && err.message ? err.message : String(err)));
  }
}

/* Render HTML with distinctive vintage lucky draw aesthetic */
function renderHtml(categories, selectedCategory, selectedRowObj, message) {
  var parts = [];

  // Build dropdown options
  var opts = '';
  var selectedLower = selectedCategory ? String(selectedCategory).toLowerCase() : null;
  for (var i = 0; i < (categories || []).length; i++) {
    var c = categories[i], cVal = String(c).toLowerCase();
    var sel = selectedLower === cVal ? ' selected' : '';
    opts += '<option value="' + escapeAttr(cVal) + '"' + sel + '>' + escapeHtml(c) + '</option>';
  }

  // Determine initial category
  var initialCategoryLower = '';
  var initialCategoryLabel = '';
  if (selectedRowObj && selectedRowObj.category) {
    initialCategoryLower = String(selectedRowObj.category).toLowerCase();
    initialCategoryLabel = String(selectedRowObj.category);
  }

  var display = selectedRowObj
    ? '<div class="result-ticket"><div class="ticket-border"></div><a href="' + escapeAttr(selectedRowObj.url) + '" class="url" target="_blank" rel="noopener">' +
      escapeHtml(selectedRowObj.url) + '</a><div class="ticket-corner tl"></div><div class="ticket-corner tr"></div><div class="ticket-corner bl"></div><div class="ticket-corner br"></div></div>'
    : (message ? '<div class="empty-state">' + escapeHtml(message) + '</div>' : '<div class="empty-state">No selection available.</div>');

  var WEBAPP_URL_JS = JSON.stringify(WEBAPP_URL);
  var INITIAL_CAT_LOWER_JS = JSON.stringify(initialCategoryLower);
  var INITIAL_CAT_LABEL_JS = JSON.stringify(initialCategoryLabel);

  parts.push('<!doctype html>');
  parts.push('<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lucky Link Draw</title>');

  // Google Fonts - Distinctive choices
  parts.push('<link rel="preconnect" href="https://fonts.googleapis.com">');
  parts.push('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>');
  parts.push('<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700,900&family=IBM+Plex+Mono:wght@400,600&display=swap" rel="stylesheet">');

  parts.push('<style>');

  // CSS Variables for cohesive theming
  parts.push(':root{');
  parts.push('--green-deep:#1a3a2e;');
  parts.push('--green-table:#2d5a45;');
  parts.push('--gold:#d4af37;');
  parts.push('--gold-dark:#b8941f;');
  parts.push('--cream:#f5f1e8;');
  parts.push('--burgundy:#8b2635;');
  parts.push('--black:#0f0f0f;');
  parts.push('--white:#fffef9;');
  parts.push('}');

  // Base styles with texture
  parts.push('*{margin:0;padding:0;box-sizing:border-box}');
  parts.push('body{');
  parts.push('font-family:"IBM Plex Mono",monospace;');
  parts.push('background:var(--green-deep);');
  parts.push('color:var(--cream);');
  parts.push('min-height:100vh;');
  parts.push('display:flex;align-items:center;justify-content:center;');
  parts.push('padding:20px;');
  parts.push('position:relative;');
  parts.push('overflow-x:hidden;');
  parts.push('}');

  // Textured background
  parts.push('body::before{');
  parts.push('content:"";position:absolute;top:0;left:0;right:0;bottom:0;');
  parts.push('background-image:');
  parts.push('repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(255,255,255,.02) 2px,rgba(255,255,255,.02) 4px),');
  parts.push('repeating-linear-gradient(90deg,transparent,transparent 2px,rgba(255,255,255,.02) 2px,rgba(255,255,255,.02) 4px);');
  parts.push('pointer-events:none;');
  parts.push('opacity:.6;');
  parts.push('}');

  // Main container - ticket-like design
  parts.push('.container{');
  parts.push('position:relative;');
  parts.push('width:100%;max-width:680px;');
  parts.push('background:var(--green-table);');
  parts.push('border:4px solid var(--gold);');
  parts.push('box-shadow:');
  parts.push('0 0 0 2px var(--black),');
  parts.push('0 0 0 6px var(--gold-dark),');
  parts.push('0 20px 60px rgba(0,0,0,.6),');
  parts.push('inset 0 2px 4px rgba(255,255,255,.1);');
  parts.push('padding:48px 40px;');
  parts.push('animation:fadeIn 0.6s ease-out;');
  parts.push('}');

  // Decorative corners
  parts.push('.container::before,');
  parts.push('.container::after{');
  parts.push('content:"";position:absolute;');
  parts.push('width:24px;height:24px;');
  parts.push('border:3px solid var(--gold);');
  parts.push('}');
  parts.push('.container::before{top:12px;left:12px;border-right:none;border-bottom:none}');
  parts.push('.container::after{top:12px;right:12px;border-left:none;border-bottom:none}');

  // Header
  parts.push('h1{');
  parts.push('font-family:"Playfair Display",serif;');
  parts.push('font-size:clamp(2rem,5vw,3.5rem);');
  parts.push('font-weight:900;');
  parts.push('text-align:center;');
  parts.push('color:var(--gold);');
  parts.push('text-transform:uppercase;');
  parts.push('letter-spacing:4px;');
  parts.push('margin-bottom:8px;');
  parts.push('text-shadow:3px 3px 0 var(--black),0 0 40px rgba(212,175,55,.4);');
  parts.push('animation:slideDown 0.8s ease-out 0.2s both;');
  parts.push('}');

  parts.push('.subtitle{');
  parts.push('text-align:center;');
  parts.push('color:var(--cream);');
  parts.push('font-size:0.85rem;');
  parts.push('letter-spacing:3px;');
  parts.push('text-transform:uppercase;');
  parts.push('margin-bottom:40px;');
  parts.push('opacity:.8;');
  parts.push('animation:slideDown 0.8s ease-out 0.3s both;');
  parts.push('}');

  // Form section
  parts.push('.form-section{');
  parts.push('margin-bottom:32px;');
  parts.push('animation:slideDown 0.8s ease-out 0.4s both;');
  parts.push('}');

  parts.push('label{');
  parts.push('display:block;');
  parts.push('font-size:0.75rem;');
  parts.push('text-transform:uppercase;');
  parts.push('letter-spacing:2px;');
  parts.push('margin-bottom:12px;');
  parts.push('color:var(--gold);');
  parts.push('font-weight:600;');
  parts.push('}');

  // Custom styled select
  parts.push('.select-wrapper{position:relative;display:inline-block;width:100%}');
  parts.push('select{');
  parts.push('width:100%;');
  parts.push('padding:16px 48px 16px 20px;');
  parts.push('font-family:"IBM Plex Mono",monospace;');
  parts.push('font-size:1rem;');
  parts.push('font-weight:600;');
  parts.push('background:var(--cream);');
  parts.push('color:var(--green-deep);');
  parts.push('border:3px solid var(--gold);');
  parts.push('box-shadow:4px 4px 0 var(--black);');
  parts.push('cursor:pointer;');
  parts.push('appearance:none;');
  parts.push('transition:all .2s ease;');
  parts.push('text-transform:uppercase;');
  parts.push('letter-spacing:1px;');
  parts.push('}');

  parts.push('select:hover{');
  parts.push('transform:translate(-2px,-2px);');
  parts.push('box-shadow:6px 6px 0 var(--black);');
  parts.push('}');

  parts.push('select:focus{');
  parts.push('outline:none;');
  parts.push('border-color:var(--burgundy);');
  parts.push('}');

  // Custom dropdown arrow
  parts.push('.select-wrapper::after{');
  parts.push('content:"▼";');
  parts.push('position:absolute;');
  parts.push('right:20px;top:50%;');
  parts.push('transform:translateY(-50%);');
  parts.push('color:var(--green-deep);');
  parts.push('font-size:0.75rem;');
  parts.push('pointer-events:none;');
  parts.push('}');

  // Result display - ticket design
  parts.push('#result{');
  parts.push('margin:32px 0;');
  parts.push('animation:slideUp 0.8s ease-out 0.5s both;');
  parts.push('}');

  parts.push('.result-ticket{');
  parts.push('position:relative;');
  parts.push('background:var(--white);');
  parts.push('padding:32px 28px;');
  parts.push('border:3px dashed var(--gold-dark);');
  parts.push('box-shadow:');
  parts.push('0 0 0 6px var(--cream),');
  parts.push('0 0 0 9px var(--gold),');
  parts.push('8px 8px 0 var(--black),');
  parts.push('0 12px 40px rgba(0,0,0,.3);');
  parts.push('animation:ticketAppear 0.6s cubic-bezier(.68,-.55,.265,1.55);');
  parts.push('}');

  // Decorative ticket corners
  parts.push('.ticket-corner{');
  parts.push('position:absolute;');
  parts.push('width:16px;height:16px;');
  parts.push('background:var(--gold);');
  parts.push('border-radius:50%;');
  parts.push('border:2px solid var(--black);');
  parts.push('}');
  parts.push('.ticket-corner.tl{top:-8px;left:-8px}');
  parts.push('.ticket-corner.tr{top:-8px;right:-8px}');
  parts.push('.ticket-corner.bl{bottom:-8px;left:-8px}');
  parts.push('.ticket-corner.br{bottom:-8px;right:-8px}');

  parts.push('.url{');
  parts.push('display:block;');
  parts.push('font-family:"IBM Plex Mono",monospace;');
  parts.push('font-size:clamp(0.9rem,2vw,1.1rem);');
  parts.push('font-weight:600;');
  parts.push('color:var(--green-deep);');
  parts.push('text-decoration:none;');
  parts.push('word-break:break-all;');
  parts.push('line-height:1.6;');
  parts.push('transition:color .2s ease;');
  parts.push('position:relative;');
  parts.push('}');

  parts.push('.url:hover{');
  parts.push('color:var(--burgundy);');
  parts.push('text-decoration:underline;');
  parts.push('text-decoration-color:var(--gold);');
  parts.push('text-decoration-thickness:2px;');
  parts.push('}');

  parts.push('.empty-state{');
  parts.push('text-align:center;');
  parts.push('padding:48px 24px;');
  parts.push('font-size:1.1rem;');
  parts.push('color:var(--cream);');
  parts.push('opacity:.7;');
  parts.push('font-style:italic;');
  parts.push('}');

  // Shuffle button - bold design
  parts.push('.button-container{');
  parts.push('text-align:center;');
  parts.push('animation:slideUp 0.8s ease-out 0.6s both;');
  parts.push('}');

  parts.push('.shuffle-btn{');
  parts.push('display:inline-block;');
  parts.push('padding:18px 48px;');
  parts.push('font-family:"Playfair Display",serif;');
  parts.push('font-size:1.3rem;');
  parts.push('font-weight:900;');
  parts.push('text-transform:uppercase;');
  parts.push('letter-spacing:3px;');
  parts.push('background:var(--burgundy);');
  parts.push('color:var(--cream);');
  parts.push('border:4px solid var(--gold);');
  parts.push('box-shadow:6px 6px 0 var(--black);');
  parts.push('cursor:pointer;');
  parts.push('transition:all .2s ease;');
  parts.push('position:relative;');
  parts.push('overflow:hidden;');
  parts.push('}');

  parts.push('.shuffle-btn::before{');
  parts.push('content:"";');
  parts.push('position:absolute;');
  parts.push('top:50%;left:50%;');
  parts.push('width:0;height:0;');
  parts.push('background:rgba(255,255,255,.2);');
  parts.push('border-radius:50%;');
  parts.push('transform:translate(-50%,-50%);');
  parts.push('transition:width .6s ease,height .6s ease;');
  parts.push('}');

  parts.push('.shuffle-btn:hover{');
  parts.push('transform:translate(-3px,-3px);');
  parts.push('box-shadow:9px 9px 0 var(--black);');
  parts.push('background:var(--gold-dark);');
  parts.push('color:var(--black);');
  parts.push('}');

  parts.push('.shuffle-btn:hover::before{');
  parts.push('width:300px;height:300px;');
  parts.push('}');

  parts.push('.shuffle-btn:active{');
  parts.push('transform:translate(2px,2px);');
  parts.push('box-shadow:2px 2px 0 var(--black);');
  parts.push('}');

  parts.push('.shuffle-btn.shuffling{');
  parts.push('animation:shuffle 0.6s ease;');
  parts.push('pointer-events:none;');
  parts.push('}');

  // Animations
  parts.push('@keyframes fadeIn{');
  parts.push('from{opacity:0}');
  parts.push('to{opacity:1}');
  parts.push('}');

  parts.push('@keyframes slideDown{');
  parts.push('from{opacity:0;transform:translateY(-30px)}');
  parts.push('to{opacity:1;transform:translateY(0)}');
  parts.push('}');

  parts.push('@keyframes slideUp{');
  parts.push('from{opacity:0;transform:translateY(30px)}');
  parts.push('to{opacity:1;transform:translateY(0)}');
  parts.push('}');

  parts.push('@keyframes ticketAppear{');
  parts.push('0%{opacity:0;transform:scale(0.8) rotate(-2deg)}');
  parts.push('50%{transform:scale(1.05) rotate(1deg)}');
  parts.push('100%{opacity:1;transform:scale(1) rotate(0)}');
  parts.push('}');

  parts.push('@keyframes shuffle{');
  parts.push('0%,100%{transform:rotate(0)}');
  parts.push('25%{transform:rotate(-3deg) scale(1.05)}');
  parts.push('75%{transform:rotate(3deg) scale(1.05)}');
  parts.push('}');

  // Loading state
  parts.push('.loading{');
  parts.push('text-align:center;');
  parts.push('padding:48px 24px;');
  parts.push('font-size:1.1rem;');
  parts.push('color:var(--gold);');
  parts.push('animation:pulse 1.5s ease-in-out infinite;');
  parts.push('}');

  parts.push('@keyframes pulse{');
  parts.push('0%,100%{opacity:.6}');
  parts.push('50%{opacity:1}');
  parts.push('}');

  // Responsive
  parts.push('@media(max-width:640px){');
  parts.push('.container{padding:32px 24px}');
  parts.push('h1{font-size:2rem;letter-spacing:2px}');
  parts.push('.subtitle{font-size:0.7rem}');
  parts.push('.shuffle-btn{padding:14px 32px;font-size:1rem}');
  parts.push('}');

  parts.push('</style></head><body>');

  // Main container
  parts.push('<div class="container">');
  parts.push('<h1>Lucky Draw</h1>');
  parts.push('<div class="subtitle">Random Link Picker</div>');

  // Form
  parts.push('<div class="form-section">');
  parts.push('<form method="get" action="' + escapeAttr(WEBAPP_URL) + '">');
  parts.push('<label for="categorySelect">Select Category</label>');
  parts.push('<div class="select-wrapper">');
  parts.push('<select id="categorySelect" name="category" onchange="fetchCategory(this.value, this.options[this.selectedIndex].text)">');
  parts.push(opts);
  parts.push('</select>');
  parts.push('</div>');
  parts.push('<noscript><div style="margin-top:16px;text-align:center;"><button type="submit" class="shuffle-btn">Apply</button></div></noscript>');
  parts.push('</form>');
  parts.push('</div>');

  // Result
  parts.push('<div id="result">' + display + '</div>');

  // Shuffle button
  if (initialCategoryLabel) {
    parts.push('<div class="button-container">');
    parts.push('<button id="shuffleBtn" type="button" class="shuffle-btn">Draw Again</button>');
    parts.push('</div>');
  }

  // JavaScript
  parts.push('<script>');
  parts.push('var WEBAPP_URL_CLIENT=' + WEBAPP_URL_JS + ';');
  parts.push('var currentCategory=' + INITIAL_CAT_LOWER_JS + ';');
  parts.push('var currentCategoryLabel=' + INITIAL_CAT_LABEL_JS + ';');

  parts.push('function showLoading(){');
  parts.push('document.getElementById("result").innerHTML=\'<div class="loading">Drawing your lucky link...</div>\';');
  parts.push('}');

  parts.push('function fetchCategory(cat, label){');
  parts.push('if(!cat){window.location.href=WEBAPP_URL_CLIENT;return;}');
  parts.push('currentCategory=cat;');
  parts.push('if(label)currentCategoryLabel=label;');
  parts.push('showLoading();');
  parts.push('var url=WEBAPP_URL_CLIENT+"?category="+encodeURIComponent(cat)+"&format=json";');
  parts.push('fetch(url).then(r=>r.json()).then(j=>{');
  parts.push('if(!j||!j.ok){');
  parts.push('document.getElementById("result").innerHTML=\'<div class="empty-state">\'+(j&&j.message?j.message:"No data")+\'</div>\';');
  parts.push('return;');
  parts.push('}');
  parts.push('var chosen=j.chosen;');
  parts.push('var result=document.getElementById("result");');
  parts.push('result.innerHTML=\'<div class="result-ticket"><div class="ticket-border"></div><a href="\'+chosen.url+\'" class="url" target="_blank" rel="noopener">\'+chosen.url+\'</a><div class="ticket-corner tl"></div><div class="ticket-corner tr"></div><div class="ticket-corner bl"></div><div class="ticket-corner br"></div></div>\';');
  parts.push('currentCategory=(chosen.category||currentCategory).toLowerCase();');
  parts.push('currentCategoryLabel=chosen.category||currentCategoryLabel;');
  parts.push('}).catch(err=>{');
  parts.push('console.warn("fetch error",err);');
  parts.push('window.location.href=WEBAPP_URL_CLIENT+"?category="+encodeURIComponent(cat);');
  parts.push('});');
  parts.push('}');

  parts.push('document.addEventListener("DOMContentLoaded",function(){');
  parts.push('var btn=document.getElementById("shuffleBtn");');
  parts.push('if(btn){');
  parts.push('btn.addEventListener("click",function(){');
  parts.push('this.classList.add("shuffling");');
  parts.push('var self=this;');
  parts.push('setTimeout(function(){self.classList.remove("shuffling")},600);');
  parts.push('fetchCategory(currentCategory,currentCategoryLabel);');
  parts.push('});');
  parts.push('}');
  parts.push('});');
  parts.push('</script>');

  parts.push('</div></body></html>');
  return parts.join('');
}

/* Helpers */
function escapeHtml(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(s) {
  return escapeHtml(s);
}

function errorPage(msg) {
  return HtmlService.createHtmlOutput(
    '<!doctype html><html><head><meta charset="utf-8"><title>Error</title>' +
    '<style>body{font-family:monospace;background:#1a3a2e;color:#f5f1e8;padding:40px;text-align:center}' +
    'h3{color:#d4af37;font-size:1.5rem}</style></head><body><h3>' +
    escapeHtml(String(msg)) + '</h3></body></html>'
  );
}
