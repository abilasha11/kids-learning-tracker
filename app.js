/* Kids Learning Tracker — dependency-free static app.
   Loads catalog.json, saves ALL progress in localStorage.
   Progress is keyed by lesson id and testKey, so replacing
   catalog.json with a newer version never wipes progress. */
'use strict';

var STORE_KEY = 'kids-learning-tracker-v1';
var UPDATE_URL = 'https://raw.githubusercontent.com/abilasha11/kids-learning-tracker/main/catalog.json';
var CATALOG_CACHE_KEY = 'kids-learning-tracker-catalog-v1';
var catalog = null;
var state = loadState();

function loadState() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var s = JSON.parse(raw);
      if (s && s.profiles && s.lessonStatus && s.testResults) return s;
    }
  } catch (e) { /* fall through to fresh state */ }
  return {
    profiles: null,            // seeded from catalog on first load
    currentProfile: null,
    lessonStatus: {},          // { profileSlug: { lessonId: 'done'|'practice'|'tested' } }
    testResults: {},           // { profileSlug: { testKey: {score,total,passed} } }
    customLessons: []          // lessons added with the Add form
  };
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
}

/* ---------- catalog updates ---------- */
/* The newest catalog.json lives in the public repo. The app checks it,
   and when it is newer than the catalog in use, shows an Update button.
   Applying an update swaps the catalog and caches it in localStorage;
   progress is keyed by lesson id / test key, so nothing is lost. */

function versionNewer(a, b) {
  var pa = String(a || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
  var pb = String(b || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
  for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}
function loadCachedCatalog() {
  try {
    var raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (raw) {
      var c = JSON.parse(raw);
      if (c && c.lessons && c.tests && c.profiles) return c;
    }
  } catch (e) { /* no cache */ }
  return null;
}
function cacheCatalog(data) {
  try { localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(data)); } catch (e) {}
}
function applyCatalog(data) {
  catalog = data;
  if (!state.profiles) {
    state.profiles = catalog.profiles.map(function (p) { return { slug: p.slug, label: p.label }; });
    state.currentProfile = state.profiles[0].slug;
  } else {
    catalog.profiles.forEach(function (p) {
      if (!state.profiles.some(function (sp) { return sp.slug === p.slug; })) {
        state.profiles.push({ slug: p.slug, label: p.label });
      }
    });
  }
  saveState();
  showCatalogVersion();
  render();
}
function countNewLessons(remote) {
  var have = {};
  catalog.lessons.forEach(function (l) { have[l.id] = true; });
  return remote.lessons.filter(function (l) { return !have[l.id]; }).length;
}
function showCatalogVersion() {
  var el = document.getElementById('catalog-version');
  if (el && catalog) el.textContent = 'Catalog v' + (catalog.catalogVersion || '?') +
    ' · ' + catalog.lessons.length + ' lessons';
}
function showUpdateBar(html) {
  var bar = document.getElementById('update-bar');
  if (!bar) return;
  bar.innerHTML = html;
  bar.hidden = false;
  var dismiss = bar.querySelector('.update-dismiss');
  if (dismiss) dismiss.addEventListener('click', function () { bar.hidden = true; });
}
function checkForUpdates(manual) {
  if (!catalog) return;
  fetch(UPDATE_URL + '?t=' + Date.now())
    .then(function (r) { if (!r.ok) throw new Error('update check'); return r.json(); })
    .then(function (remote) {
      if (!remote || !remote.lessons || !remote.tests) throw new Error('bad catalog');
      if (versionNewer(remote.catalogVersion, catalog.catalogVersion)) {
        var n = countNewLessons(remote);
        showUpdateBar(
          '<span>⬆ Update available: catalog v' + remote.catalogVersion +
          (n ? ' — ' + n + ' new lesson' + (n === 1 ? '' : 's') : '') + '.</span>' +
          '<button class="update-btn" type="button">Update now</button>' +
          '<button class="update-dismiss" type="button" aria-label="Dismiss">✕</button>');
        document.querySelector('#update-bar .update-btn').addEventListener('click', function () {
          applyCatalog(remote);
          cacheCatalog(remote);
          showUpdateBar('<span>✅ Updated to catalog v' + remote.catalogVersion +
            ' — ' + remote.lessons.length + ' lessons. Your progress is saved.</span>' +
            '<button class="update-dismiss" type="button" aria-label="Dismiss">✕</button>');
          var d = document.querySelector('#update-bar .update-dismiss');
          if (d) d.addEventListener('click', function () {
            document.getElementById('update-bar').hidden = true;
          });
        });
      } else if (manual) {
        showUpdateBar('<span>✅ You\'re up to date — catalog v' + catalog.catalogVersion + '.</span>' +
          '<button class="update-dismiss" type="button" aria-label="Dismiss">✕</button>');
      }
    })
    .catch(function () {
      if (manual) {
        showUpdateBar('<span>Couldn\'t check for updates — please check your connection and try again.</span>' +
          '<button class="update-dismiss" type="button" aria-label="Dismiss">✕</button>');
      }
    });
}

/* ---------- data helpers ---------- */

function allLessons() {
  return catalog.lessons.concat(state.customLessons);
}
function lessonsForProfile(slug) {
  return allLessons()
    .filter(function (l) { return l.profileKey === slug || l.profileKey === 'shared'; })
    .slice()
    .sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
}
function testForChapter(slug, subject, chapter) {
  var t = catalog.tests.filter(function (x) {
    return (x.profileKey === slug || x.profileKey === 'shared') &&
           x.subject === subject && x.chapter === chapter;
  })[0];
  if (t) return t;
  // Chapters created through the Add form get a test assembled
  // from their own lessons' practice questions.
  var lessons = lessonsForProfile(slug).filter(function (l) {
    return l.subject === subject && l.chapter === chapter;
  });
  var qs = [];
  lessons.forEach(function (l) {
    if (l.q1) qs.push({ q: l.q1, a: l.a1 || '' });
    if (l.q2) qs.push({ q: l.q2, a: l.a2 || '' });
  });
  if (!qs.length) return null;
  return {
    testKey: 'custom::' + slug + '::' + subject + '::' + chapter,
    profileKey: slug, subject: subject, chapter: chapter,
    questions: qs.slice(0, 5)
  };
}
function chaptersForProfile(slug) {
  // [{subject, chapter, lessons:[...], test}] in catalog order
  var groups = [], byKey = {};
  lessonsForProfile(slug).forEach(function (l) {
    var key = l.subject + '::' + l.chapter;
    if (!byKey[key]) {
      byKey[key] = { subject: l.subject, chapter: l.chapter, lessons: [] };
      groups.push(byKey[key]);
    }
    byKey[key].lessons.push(l);
  });
  groups.forEach(function (g) { g.test = testForChapter(slug, g.subject, g.chapter); });
  return groups;
}
/* Flat walk: lesson, lesson, …, chapter test, next chapter … */
function stepsForProfile(slug) {
  var steps = [];
  chaptersForProfile(slug).forEach(function (g) {
    g.lessons.forEach(function (l) { steps.push({ type: 'lesson', lesson: l }); });
    if (g.test) steps.push({ type: 'test', test: g.test });
  });
  return steps;
}
function statusOf(slug, lessonId) {
  var m = state.lessonStatus[slug] || {};
  return m[String(lessonId)] || null;
}
function setStatus(slug, lessonId, status) {
  if (!state.lessonStatus[slug]) state.lessonStatus[slug] = {};
  if (status) state.lessonStatus[slug][String(lessonId)] = status;
  else delete state.lessonStatus[slug][String(lessonId)];
  saveState();
}
function resultOf(slug, testKey) {
  var m = state.testResults[slug] || {};
  return m[testKey] || null;
}
function isCovered(status) { return status === 'done' || status === 'tested'; }
function chapterMastered(slug, g) {
  var lessonsDone = g.lessons.every(function (l) { return isCovered(statusOf(slug, l.id)); });
  var r = g.test ? resultOf(slug, g.test.testKey) : null;
  return lessonsDone && !!(r && r.passed);
}
function youtubeEmbed(url) {
  if (!url) return null;
  var m = url.match(/youtu\.be\/([\w-]{6,})/) ||
          url.match(/[?&]v=([\w-]{6,})/) ||
          url.match(/youtube\.com\/embed\/([\w-]{6,})/) ||
          url.match(/youtube\.com\/shorts\/([\w-]{6,})/);
  return m ? 'https://www.youtube.com/embed/' + m[1] : null;
}
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function currentProfile() {
  return state.profiles.filter(function (p) { return p.slug === state.currentProfile; })[0] ||
         state.profiles[0];
}

/* ---------- rendering ---------- */

var app = document.getElementById('app');

function renderProfileBar() {
  var bar = document.getElementById('profile-bar');
  var html = state.profiles.map(function (p) {
    var active = p.slug === currentProfile().slug ? ' active' : '';
    return '<button class="profile-chip' + active + '" data-profile="' + esc(p.slug) + '">' +
           esc(p.label) + '</button>';
  }).join('');
  html += '<button class="profile-chip small" id="rename-profile">✎ Rename</button>' +
          '<button class="profile-chip small" id="add-profile">＋ Add learner</button>';
  bar.innerHTML = html;
  bar.querySelectorAll('[data-profile]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.currentProfile = btn.getAttribute('data-profile');
      saveState(); render();
    });
  });
  document.getElementById('rename-profile').addEventListener('click', function () {
    var p = currentProfile();
    var label = window.prompt('New name for this learner profile:', p.label);
    if (label && label.trim()) { p.label = label.trim(); saveState(); render(); }
  });
  document.getElementById('add-profile').addEventListener('click', function () {
    var label = window.prompt('Name or label for the new learner (e.g. Grade 3):');
    if (!label || !label.trim()) return;
    var slug = 'learner-' + Date.now().toString(36);
    state.profiles.push({ slug: slug, label: label.trim() });
    state.currentProfile = slug;
    saveState(); render();
  });
}

function progressBar(pct) {
  return '<div class="progress-track"><div class="progress-fill" style="width:' +
         pct + '%"></div></div>';
}

function viewHome() {
  var p = currentProfile();
  var lessons = lessonsForProfile(p.slug);
  var done = lessons.filter(function (l) { return isCovered(statusOf(p.slug, l.id)); });
  var practice = lessons.filter(function (l) { return statusOf(p.slug, l.id) === 'practice'; });
  var pct = lessons.length ? Math.round(done.length / lessons.length * 100) : 0;
  var groups = chaptersForProfile(p.slug);
  var stars = groups.filter(function (g) {
    var r = g.test ? resultOf(p.slug, g.test.testKey) : null;
    return r && r.passed;
  }).length;
  var upNext = lessons.filter(function (l) { return !isCovered(statusOf(p.slug, l.id)); })[0];

  var html = '<div class="card"><h1>' + esc(p.label) + ' — keep going!</h1>' +
    '<div class="stats">' +
    '<div class="stat"><div class="num">' + pct + '%</div><div class="lbl">complete</div></div>' +
    '<div class="stat"><div class="num">' + done.length + ' / ' + lessons.length + '</div><div class="lbl">lessons done</div></div>' +
    '<div class="stat"><div class="num"><span class="star">★</span> ' + stars + '</div><div class="lbl">chapter stars</div></div>' +
    '</div>' + progressBar(pct) + '</div>';

  if (upNext) {
    html += '<div class="card"><h2>Up next</h2><p><strong>' + esc(upNext.subject) + ' · ' +
      esc(upNext.chapter) + '</strong> — ' + esc(upNext.title) + '</p>' +
      '<a class="btn" href="' + lessonHash(upNext) + '">▶ Start learning</a></div>';
  } else if (lessons.length) {
    html += '<div class="card"><h2>🎉 All lessons covered!</h2><p>Every lesson is marked Done or Tested out.</p></div>';
  }

  if (practice.length) {
    html += '<div class="card"><h2>Practice again</h2>';
    practice.forEach(function (l) {
      html += '<div class="lesson-row"><a href="' + lessonHash(l) + '">' +
        esc(l.chapter) + ' — ' + esc(l.title) + '</a>' +
        '<span class="status-dot practice">↻ practice again</span></div>';
    });
    html += '</div>';
  }

  var subjects = [];
  groups.forEach(function (g) { if (subjects.indexOf(g.subject) === -1) subjects.push(g.subject); });
  html += '<div class="card"><h2>Subjects</h2><div class="tile-grid">';
  subjects.forEach(function (s) {
    var gs = groups.filter(function (g) { return g.subject === s; });
    var total = 0, cov = 0;
    gs.forEach(function (g) {
      total += g.lessons.length;
      cov += g.lessons.filter(function (l) { return isCovered(statusOf(p.slug, l.id)); }).length;
    });
    html += '<a class="tile" href="#/subject/' + encodeURIComponent(s) + '">' +
      '<div class="tile-title">' + esc(s) + '</div>' +
      '<div class="tile-sub">' + gs.length + ' chapters · ' + cov + ' of ' + total + ' lessons done</div></a>';
  });
  html += '</div></div>';
  app.innerHTML = html;
}

function viewSubject(subject) {
  var p = currentProfile();
  var groups = chaptersForProfile(p.slug).filter(function (g) { return g.subject === subject; });
  var html = '<p><a href="#/">← Home</a></p><div class="card"><h1>' + esc(subject) + '</h1>';
  groups.forEach(function (g) {
    var cov = g.lessons.filter(function (l) { return isCovered(statusOf(p.slug, l.id)); }).length;
    var r = g.test ? resultOf(p.slug, g.test.testKey) : null;
    var badge = chapterMastered(p.slug, g)
      ? ' <span class="badge mastered">★ Mastered</span>'
      : (r && r.passed ? ' <span class="badge passed">★ Test passed</span>' : '');
    html += '<div class="lesson-row"><a href="#/chapter/' + encodeURIComponent(g.subject) + '/' +
      encodeURIComponent(g.chapter) + '">' + esc(g.chapter) + '</a>' + badge +
      '<span class="status-dot">' + cov + ' / ' + g.lessons.length + ' lessons</span></div>';
  });
  html += '</div>';
  app.innerHTML = html;
}

function viewChapter(subject, chapter) {
  var p = currentProfile();
  var g = chaptersForProfile(p.slug).filter(function (x) {
    return x.subject === subject && x.chapter === chapter;
  })[0];
  if (!g) { app.innerHTML = '<p>Chapter not found. <a href="#/">Go home</a></p>'; return; }
  var html = '<p><a href="#/subject/' + encodeURIComponent(subject) + '">← ' + esc(subject) + '</a></p>' +
    '<div class="card"><h1>' + esc(chapter) + '</h1>';
  g.lessons.forEach(function (l, i) {
    var st = statusOf(p.slug, l.id);
    var dot = st === 'done' ? '<span class="status-dot done">✓ done</span>'
      : st === 'tested' ? '<span class="status-dot done">✓ tested out</span>'
      : st === 'practice' ? '<span class="status-dot practice">↻ practice again</span>'
      : '<span class="status-dot">not started</span>';
    html += '<div class="lesson-row"><a href="' + lessonHash(l) + '">Lesson ' + (l.lessonNo || i + 1) +
      ' — ' + esc(l.title) + '</a>' + dot + '</div>';
  });
  if (g.test) {
    var r = resultOf(p.slug, g.test.testKey);
    html += '<div class="lesson-row"><a href="' + testHash(g.test) + '">📝 Chapter test</a>' +
      (r ? '<span class="status-dot ' + (r.passed ? 'done' : 'practice') + '">' +
        (r.passed ? '★ passed' : 'try again') + ' — ' + r.score + '/' + r.total + '</span>'
         : '<span class="status-dot">not taken</span>') + '</div>';
  }
  if (chapterMastered(p.slug, g)) html += '<p><span class="badge mastered">★ Chapter mastered!</span></p>';
  html += '</div>';
  app.innerHTML = html;
}

function lessonHash(l) { return '#/lesson/' + encodeURIComponent(String(l.id)); }
function testHash(t) { return '#/test/' + encodeURIComponent(t.testKey); }

function stepNav(slug, steps, idx) {
  var prev = idx > 0 ? steps[idx - 1] : null;
  var next = idx < steps.length - 1 ? steps[idx + 1] : null;
  function hrefFor(s) {
    return s.type === 'lesson' ? lessonHash(s.lesson) : testHash(s.test);
  }
  return '<div class="step-nav">' +
    (prev ? '<a class="btn secondary" href="' + hrefFor(prev) + '">← Previous</a>' : '<span></span>') +
    '<span class="step-count">Step ' + (idx + 1) + ' of ' + steps.length + '</span>' +
    (next ? '<a class="btn" href="' + hrefFor(next) + '">Next →</a>'
          : '<a class="btn" href="#/">Finish 🏁</a>') +
    '</div>';
}

function qaBlock(q, a, n) {
  return '<div class="qa"><div class="q">' + n + '. ' + esc(q) + '</div>' +
    '<button class="btn ghost no-print" data-reveal>Show answer</button>' +
    '<div class="answer">' + esc(a) + '</div></div>';
}

function viewLesson(id) {
  var p = currentProfile();
  var lesson = allLessons().filter(function (l) { return String(l.id) === String(id); })[0];
  if (!lesson) { app.innerHTML = '<p>Lesson not found. <a href="#/">Go home</a></p>'; return; }
  var steps = stepsForProfile(p.slug);
  var idx = -1;
  steps.forEach(function (s, i) { if (s.type === 'lesson' && String(s.lesson.id) === String(id)) idx = i; });
  var st = statusOf(p.slug, lesson.id);
  var embed = youtubeEmbed(lesson.videoUrl);

  var html = '<p><a href="#/chapter/' + encodeURIComponent(lesson.subject) + '/' +
    encodeURIComponent(lesson.chapter) + '">← ' + esc(lesson.chapter) + '</a></p>' +
    '<div class="card"><h1>' + esc(lesson.title) + '</h1>' +
    '<p class="status-dot">' + esc(lesson.subject) + ' · ' + esc(lesson.chapter) +
    (lesson.lessonNo ? ' · Lesson ' + lesson.lessonNo : '') + '</p>';
  if (embed) {
    html += '<div class="video-wrap"><iframe src="' + embed +
      '" title="Lesson video" allowfullscreen loading="lazy"></iframe></div>';
  } else if (lesson.videoUrl) {
    html += '<p><a class="btn" href="' + esc(lesson.videoUrl) + '" target="_blank" rel="noopener">▶ Watch the video</a></p>';
  }
  html += '<h2>Practice questions</h2>';
  if (lesson.q1) html += qaBlock(lesson.q1, lesson.a1, 1);
  if (lesson.q2) html += qaBlock(lesson.q2, lesson.a2, 2);
  html += '<h2>How did it go?</h2><div class="mark-row">' +
    '<button class="mark-btn' + (st === 'done' ? ' selected-done' : '') + '" data-mark="done">✓ Done</button>' +
    '<button class="mark-btn' + (st === 'practice' ? ' selected-practice' : '') + '" data-mark="practice">↻ Practice again</button>' +
    '<button class="mark-btn' + (st === 'tested' ? ' selected-tested' : '') + '" data-mark="tested">★ Tested out</button>' +
    (st ? '<button class="mark-btn" data-mark="">Clear</button>' : '') +
    '</div></div>';
  if (idx >= 0) html += stepNav(p.slug, steps, idx);
  app.innerHTML = html;

  app.querySelectorAll('[data-reveal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      btn.nextElementSibling.classList.toggle('shown');
      btn.textContent = btn.nextElementSibling.classList.contains('shown') ? 'Hide answer' : 'Show answer';
    });
  });
  app.querySelectorAll('[data-mark]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setStatus(p.slug, lesson.id, btn.getAttribute('data-mark') || null);
      viewLesson(id);
    });
  });
}

function viewTest(testKey) {
  var p = currentProfile();
  var groups = chaptersForProfile(p.slug);
  var test = null;
  groups.forEach(function (g) { if (g.test && g.test.testKey === testKey) test = g.test; });
  if (!test) { app.innerHTML = '<p>Test not found. <a href="#/">Go home</a></p>'; return; }
  var steps = stepsForProfile(p.slug);
  var idx = -1;
  steps.forEach(function (s, i) { if (s.type === 'test' && s.test.testKey === testKey) idx = i; });
  var prev = resultOf(p.slug, testKey);
  var picks = {}; // questionIndex -> true (got it) / false (not yet)

  var html = '<p><a href="#/chapter/' + encodeURIComponent(test.subject) + '/' +
    encodeURIComponent(test.chapter) + '">← ' + esc(test.chapter) + '</a></p>' +
    '<div class="card"><h1>📝 ' + esc(test.chapter) + ' — Chapter Test</h1>' +
    '<p>Answer each question, reveal the answer to check yourself, then mark whether you got it right. ' +
    'You pass with 4 of 5 (80%) or better — passing earns a <span class="star">★</span> star!</p>';
  if (prev) {
    html += '<div class="notice">Last score: <strong>' + prev.score + ' / ' + prev.total + '</strong> — ' +
      (prev.passed ? '★ passed!' : 'not yet — keep practicing!') + '</div>';
  }
  test.questions.forEach(function (item, i) {
    html += '<div class="qa"><div class="q">' + (i + 1) + '. ' + esc(item.q) + '</div>' +
      '<button class="btn ghost no-print" data-reveal="' + i + '">Show answer</button>' +
      '<div class="answer" id="ans-' + i + '">' + esc(item.a) + '</div>' +
      '<div class="selfcheck no-print">' +
      '<button data-pick="' + i + ':1">✓ I got it right</button>' +
      '<button data-pick="' + i + ':0">↻ Not yet</button></div></div>';
  });
  html += '<button class="btn good" id="score-test">Score my test</button> ' +
    '<span id="score-out" aria-live="polite"></span></div>';
  if (idx >= 0) html += stepNav(p.slug, steps, idx);
  app.innerHTML = html;

  app.querySelectorAll('[data-reveal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var a = document.getElementById('ans-' + btn.getAttribute('data-reveal'));
      a.classList.toggle('shown');
      btn.textContent = a.classList.contains('shown') ? 'Hide answer' : 'Show answer';
    });
  });
  app.querySelectorAll('[data-pick]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var parts = btn.getAttribute('data-pick').split(':');
      var qi = parts[0];
      picks[qi] = parts[1] === '1';
      btn.parentElement.querySelectorAll('button').forEach(function (b) {
        b.classList.remove('picked-right', 'picked-wrong');
      });
      btn.classList.add(picks[qi] ? 'picked-right' : 'picked-wrong');
    });
  });
  document.getElementById('score-test').addEventListener('click', function () {
    var total = test.questions.length;
    var answered = Object.keys(picks).length;
    var out = document.getElementById('score-out');
    if (answered < total) {
      out.textContent = ' Mark every question first (' + answered + ' of ' + total + ' marked).';
      return;
    }
    var score = Object.keys(picks).filter(function (k) { return picks[k]; }).length;
    var passed = score / total >= 0.8;
    if (!state.testResults[p.slug]) state.testResults[p.slug] = {};
    state.testResults[p.slug][testKey] = { score: score, total: total, passed: passed };
    saveState();
    out.innerHTML = ' You scored <strong>' + score + ' of ' + total + '</strong> — ' +
      (passed ? '★ test passed!' : 'not yet (you need 4 of 5). Practice and try again!');
  });
}

function viewAdd() {
  var p = currentProfile();
  var subjects = [];
  chaptersForProfile(p.slug).forEach(function (g) {
    if (subjects.indexOf(g.subject) === -1) subjects.push(g.subject);
  });
  var html = '<div class="card"><h1>＋ Add a lesson</h1>' +
    '<p>Custom lessons are stored only in this browser, for <strong>' + esc(p.label) + '</strong>. ' +
    'If the chapter is new, a chapter test is made from its lessons’ questions automatically.</p>' +
    '<form class="add-form" id="add-form">' +
    '<label>Lesson title <input name="title" required></label>' +
    '<label>YouTube video URL <input name="videoUrl" type="url" placeholder="https://youtu.be/…" required></label>' +
    '<label>Subject <input name="subject" list="subject-list" value="' + esc(subjects[0] || '') + '" required>' +
    '<datalist id="subject-list">' + subjects.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist></label>' +
    '<label>Chapter <input name="chapter" required></label>' +
    '<label>Practice question 1 <input name="q1"></label>' +
    '<label>Answer 1 <input name="a1"></label>' +
    '<label>Practice question 2 <input name="q2"></label>' +
    '<label>Answer 2 <input name="a2"></label>' +
    '<p><button class="btn" type="submit">Add lesson</button></p></form></div>';
  app.innerHTML = html;
  document.getElementById('add-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    var maxOrder = allLessons().reduce(function (m, l) { return Math.max(m, l.sortOrder || 0); }, 0);
    var lesson = {
      id: 'custom-' + Date.now().toString(36),
      profileKey: p.slug,
      subject: f.subject.value.trim(),
      chapter: f.chapter.value.trim(),
      lessonNo: null,
      title: f.title.value.trim(),
      videoUrl: f.videoUrl.value.trim(),
      q1: f.q1.value.trim(), a1: f.a1.value.trim(),
      q2: f.q2.value.trim(), a2: f.a2.value.trim(),
      sortOrder: maxOrder + 1
    };
    state.customLessons.push(lesson);
    saveState();
    window.location.hash = lessonHash(lesson);
  });
}

function viewReport() {
  var html = '<div class="card"><h1>🖨 Learning Report</h1>' +
    '<p class="no-print"><button class="btn" onclick="window.print()">Print this report</button></p>';
  state.profiles.forEach(function (p) {
    var groups = chaptersForProfile(p.slug);
    var lessons = lessonsForProfile(p.slug);
    var done = lessons.filter(function (l) { return isCovered(statusOf(p.slug, l.id)); }).length;
    html += '<h2>' + esc(p.label) + ' — ' + done + ' of ' + lessons.length + ' lessons covered</h2>' +
      '<table class="report"><tr><th>Subject</th><th>Chapter</th><th>Lessons</th><th>Test</th><th>Status</th></tr>';
    groups.forEach(function (g) {
      var cov = g.lessons.filter(function (l) { return isCovered(statusOf(p.slug, l.id)); }).length;
      var r = g.test ? resultOf(p.slug, g.test.testKey) : null;
      html += '<tr><td>' + esc(g.subject) + '</td><td>' + esc(g.chapter) + '</td>' +
        '<td>' + cov + ' / ' + g.lessons.length + '</td>' +
        '<td>' + (r ? r.score + ' / ' + r.total + (r.passed ? ' ★' : '') : '—') + '</td>' +
        '<td>' + (chapterMastered(p.slug, g) ? '★ Mastered' : cov === g.lessons.length ? 'Lessons done' : 'In progress') + '</td></tr>';
    });
    html += '</table>';
  });
  html += '</div>';
  app.innerHTML = html;
}

/* ---------- router ---------- */

function render() {
  renderProfileBar();
  var hash = window.location.hash.replace(/^#/, '') || '/';
  var parts = hash.split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length) return viewHome();
  if (parts[0] === 'subject' && parts[1]) return viewSubject(parts[1]);
  if (parts[0] === 'chapter' && parts[2]) return viewChapter(parts[1], parts[2]);
  if (parts[0] === 'lesson' && parts[1]) return viewLesson(parts[1]);
  if (parts[0] === 'test' && parts[1]) return viewTest(parts[1]);
  if (parts[0] === 'add') return viewAdd();
  if (parts[0] === 'report') return viewReport();
  return viewHome();
}
window.addEventListener('hashchange', render);

/* ---------- boot ---------- */

fetch('catalog.json')
  .then(function (r) { if (!r.ok) throw new Error('catalog'); return r.json(); })
  .then(function (data) {
    var cached = loadCachedCatalog();
    if (cached && versionNewer(cached.catalogVersion, data.catalogVersion)) data = cached;
    applyCatalog(data);
    var btn = document.getElementById('check-updates');
    if (btn) btn.addEventListener('click', function () { checkForUpdates(true); });
    checkForUpdates(false);
  })
  .catch(function () {
    app.innerHTML = '<div class="notice"><strong>Could not load catalog.json.</strong> ' +
      'This app needs to be served over http(s) — for example run ' +
      '<code>python3 -m http.server</code> in this folder and open ' +
      '<code>http://localhost:8000</code>. Opening index.html directly from the file system ' +
      'cannot load the catalog in most browsers.</div>';
  });
