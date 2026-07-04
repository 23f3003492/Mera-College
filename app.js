/* ── State ── */
let courses = [];
let currentCourseId = null;
let currentLectureUrl = null;
let hls = null;

/* ── DOM refs ── */
const overlay        = document.getElementById('overlay');
const overlayIcon    = document.getElementById('overlayIcon');
const overlayTitle   = document.getElementById('overlayTitle');
const overlayMsg     = document.getElementById('overlayMsg');
const shell          = document.getElementById('shell');

const courseList     = document.getElementById('courseList');
const courseCount    = document.getElementById('courseCount');
const courseSearch   = document.getElementById('courseSearch');

const lectureList    = document.getElementById('lectureList');
const lectureCount   = document.getElementById('lectureCount');
const lectureSearch  = document.getElementById('lectureSearch');

const player         = document.getElementById('player');
const playerPlaceholder = document.getElementById('playerPlaceholder');
const nowPlaying     = document.getElementById('nowPlaying');
const nowCourse      = document.getElementById('nowCourse');
const nowTitle       = document.getElementById('nowTitle');

const themeBtn       = document.getElementById('themeBtn');
const moonIcon       = document.getElementById('moonIcon');
const sunIcon        = document.getElementById('sunIcon');

/* ── Theme ── */
themeBtn.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  moonIcon.style.display = isDark ? 'none'  : '';
  sunIcon.style.display  = isDark ? ''      : 'none';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
});
// Restore saved theme
if (localStorage.getItem('theme') === 'dark') {
  document.body.classList.add('dark');
  moonIcon.style.display = 'none';
  sunIcon.style.display  = '';
}

/* ── Boot ── */
(async function init() {
  try {
    const res = await fetch('courses.json');
    if (!res.ok) throw new Error(`HTTP ${res.status} – courses.json not found`);

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error('courses.json is empty or invalid');

    courses = data;
    overlay.style.display = 'none';
    shell.style.display   = 'flex';
    renderCourses(courses);

  } catch (err) {
    overlayIcon.className = 'err-icon';
    overlayIcon.textContent = '⚠️';
    overlayTitle.textContent = 'Failed to load';
    overlayMsg.innerHTML = `<strong>${err.message}</strong><br><br>
      Make sure <code>courses.json</code> is committed to the repo and GitHub Pages has finished deploying.<br><br>
      <small style="opacity:.6">Open DevTools → Console for more details.</small>`;
  }
})();

/* ── Render courses ── */
function renderCourses(list) {
  courseCount.textContent = list.length;
  courseList.innerHTML = '';
  list.forEach(course => {
    const li = document.createElement('li');
    li.className = 'course-item' + (course.id === currentCourseId ? ' active' : '');
    li.innerHTML = `<div class="c-title">${course.title}</div>
                    <div class="c-meta">📹 ${course.lectures.length} lectures</div>`;
    li.addEventListener('click', () => selectCourse(course.id));
    courseList.appendChild(li);
  });
}

/* ── Select course ── */
function selectCourse(id) {
  currentCourseId = id;
  const course = courses.find(c => c.id === id);
  if (!course) return;

  // Update sidebar active state
  document.querySelectorAll('.course-item').forEach(el => el.classList.remove('active'));
  event.currentTarget && event.currentTarget.classList.add('active');
  renderCourses(filterCourses()); // re-render to apply active class properly

  renderLectures(course);
}

/* ── Render lectures ── */
function renderLectures(course) {
  lectureCount.textContent = course.lectures.length;
  lectureSearch.value = '';
  renderLectureList(course.lectures, course);
}

function renderLectureList(list, course) {
  lectureList.innerHTML = '';
  if (list.length === 0) {
    lectureList.innerHTML = '<li class="empty-hint">No lectures match your search.</li>';
    return;
  }
  list.forEach((lec, i) => {
    const li = document.createElement('li');
    li.className = 'lecture-item' + (lec.url === currentLectureUrl ? ' active' : '');
    li.innerHTML = `<div class="l-num">${i + 1}</div>
                    <div class="l-title">${lec.title}</div>`;
    li.addEventListener('click', () => playLecture(course.title, lec.title, lec.url));
    lectureList.appendChild(li);
  });
}

/* ── Play lecture ── */
function playLecture(courseTitle, lectureTitle, url) {
  currentLectureUrl = url;

  // Update lecture list active state
  const course = courses.find(c => c.id === currentCourseId);
  if (course) renderLectureList(filterLectures(course.lectures), course);

  // Show player info
  playerPlaceholder.style.display = 'none';
  nowPlaying.style.display = 'block';
  nowCourse.textContent = courseTitle;
  nowTitle.textContent  = lectureTitle;

  // HLS setup
  if (hls) { hls.destroy(); hls = null; }

  if (Hls.isSupported()) {
    hls = new Hls();
    hls.loadSource(url);
    hls.attachMedia(player);
    hls.once(Hls.Events.MANIFEST_PARSED, () => player.play().catch(() => {}));
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (data.fatal) {
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
        else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
        else { hls.destroy(); hls = null; }
      }
    });
  } else if (player.canPlayType('application/vnd.apple.mpegurl')) {
    player.src = url;
    player.play().catch(() => {});
  }
}

/* ── Search filters ── */
courseSearch.addEventListener('input', () => renderCourses(filterCourses()));

function filterCourses() {
  const q = courseSearch.value.trim().toLowerCase();
  return q ? courses.filter(c => c.title.toLowerCase().includes(q)) : courses;
}

lectureSearch.addEventListener('input', () => {
  const course = courses.find(c => c.id === currentCourseId);
  if (course) renderLectureList(filterLectures(course.lectures), course);
});

function filterLectures(lectures) {
  const q = lectureSearch.value.trim().toLowerCase();
  return q ? lectures.filter(l => l.title.toLowerCase().includes(q)) : lectures;
}
