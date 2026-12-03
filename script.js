/* ==========================================================================
   СРС 1.2 · Обслуживание и настройка ПК — script.js
   ES6+: const/let, стрелочные функции, шаблонные строки, деструктуризация.
   Механики: тема (localStorage), аккордеон, табы, модальное окно, «Наверх»,
   поиск по темам, карусель, прогресс чтения, валидация формы, лайки и счётчик.
   ========================================================================== */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- Безопасная работа с localStorage ---------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(`srs12.${key}`); return v === null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`srs12.${key}`, JSON.stringify(value)); } catch { /* приватный режим */ }
  },
};

const root = document.documentElement;
root.classList.add('js');
const topics = window.TOPICS || [];

/* ---------- 1. Светлая / тёмная тема ---------- */
const themeBtn = $('#themeBtn');
const applyTheme = (theme) => {
  root.dataset.theme = theme;
  themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
};
applyTheme(store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
themeBtn.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next); store.set('theme', next);
});

/* ---------- 2. Мобильное меню (гамбургер) ---------- */
const sidebar = $('#sidebar'), burger = $('#burger'), scrim = $('#scrim');
const setMenu = (open) => {
  sidebar.classList.toggle('is-open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Закрыть меню тем' : 'Открыть меню тем');
  scrim.hidden = !open;
  document.body.style.overflow = open && innerWidth <= 900 ? 'hidden' : '';
};
burger.addEventListener('click', () => setMenu(!sidebar.classList.contains('is-open')));
scrim.addEventListener('click', () => setMenu(false));
$$('.menu__link').forEach((a) => a.addEventListener('click', () => { if (innerWidth <= 900) setMenu(false); }));
addEventListener('resize', () => { if (innerWidth > 900) setMenu(false); });

/* ---------- 3. Группы меню (сворачивание) ---------- */
$$('.menu__gb').forEach((btn) => {
  const list = document.getElementById(btn.getAttribute('aria-controls'));
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    list.hidden = open;
  });
});
const openGroupOf = (li) => {
  const list = li.closest('.menu__list'); if (!list || !list.hidden) return;
  list.hidden = false; $(`[aria-controls="${list.id}"]`).setAttribute('aria-expanded', 'true');
};

/* ---------- 4. Поиск / фильтр по темам ---------- */
const search = $('#search'), clearBtn = $('#searchClear'), emptyMsg = $('#menuEmpty');
const items = $$('.menu li[data-id]');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const runSearch = () => {
  const q = search.value.trim().toLowerCase();
  clearBtn.hidden = !q;
  let shown = 0;
  items.forEach((li) => {
    const { id } = li.dataset;
    const t = topics.find((x) => String(x.id) === id);
    const title = t ? t.title : li.textContent;
    const hit = !q || title.toLowerCase().includes(q) || id === q;
    li.hidden = !hit;
    const span = $('.menu__t', li);
    span.innerHTML = q && hit ? title.replace(new RegExp(`(${esc(q)})`, 'ig'), '<mark>$1</mark>') : title;
    if (hit) shown++;
  });
  $$('.menu__group').forEach((g) => {
    const any = $$('li[data-id]', g).some((li) => !li.hidden);
    g.hidden = !any;
    if (q && any) { const l = $('.menu__list', g); l.hidden = false; $('.menu__gb', g).setAttribute('aria-expanded', 'true'); }
  });
  emptyMsg.hidden = shown > 0;
};
search.addEventListener('input', runSearch);
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { const first = items.find((li) => !li.hidden); if (first) { $('a', first).click(); } }
  if (e.key === 'Escape') { search.value = ''; runSearch(); }
});
clearBtn.addEventListener('click', () => { search.value = ''; runSearch(); search.focus(); });
addEventListener('keydown', (e) => {
  const typing = /input|textarea|select/i.test(e.target.tagName);
  if (e.key === '/' && !typing) { e.preventDefault(); if (innerWidth <= 900) setMenu(true); search.focus(); }
});

/* ---------- 5. Подсветка активного пункта + «изучено» ---------- */
const seen = new Set(store.get('seen', []));
const sections = $$('.topic');
const links = new Map($$('.menu__link').map((a) => [a.getAttribute('href').slice(1), a]));
const updateProgress = () => {
  const n = seen.size;
  $('#meterTxt').textContent = `${n} из ${topics.length || 36} тем`;
  $('#meterFill').style.width = `${(n / (topics.length || 36)) * 100}%`;
  $('#pill').textContent = `${n} / ${topics.length || 36}`;
  items.forEach((li) => li.classList.toggle('is-seen', seen.has(+li.dataset.id)));
};
const setActive = (id) => {
  links.forEach((a, key) => {
    const on = key === id;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  });
  const a = links.get(id); if (!a) return;
  openGroupOf(a.closest('li'));
  const sb = sidebar, ar = a.getBoundingClientRect(), sr = sb.getBoundingClientRect();
  if (ar.top < sr.top + 120 || ar.bottom > sr.bottom - 20) sb.scrollTo({ top: sb.scrollTop + ar.top - sr.top - sr.height / 2, behavior: 'smooth' });
};
const seenTimers = new Map();
const spy = new IntersectionObserver((entries) => {
  entries.forEach(({ isIntersecting, target }) => {
    const n = +target.id.replace('tema-', '');
    if (!isIntersecting) { clearTimeout(seenTimers.get(n)); return; }
    setActive(target.id);
    if (!seen.has(n)) {   // «изучено», если тема остаётся в фокусе более 1,5 секунды
      seenTimers.set(n, setTimeout(() => { seen.add(n); store.set('seen', [...seen]); updateProgress(); }, 1500));
    }
  });
}, { rootMargin: '-35% 0px -55% 0px' });
const reveal = new IntersectionObserver((entries) => {
  entries.forEach(({ isIntersecting, target }) => { if (isIntersecting) { target.classList.add('is-visible'); reveal.unobserve(target); } });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
sections.forEach((s) => { spy.observe(s); reveal.observe(s); });
updateProgress();

/* ---------- 6. Прогресс чтения и кнопка «Наверх» ---------- */
const bar = $('#readBar'), toTop = $('#toTop');
let ticking = false;
const onScroll = () => {
  const h = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = `${h > 0 ? (scrollY / h) * 100 : 0}%`;
  toTop.hidden = scrollY < 700;
  ticking = false;
};
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();
toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
$('#randomBtn').addEventListener('click', () => {
  const t = topics[Math.floor(Math.random() * topics.length)];
  const el = document.getElementById(`tema-${t.id}`); if (el) { el.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', `#tema-${t.id}`); }
});

/* ---------- 7. Табы (с управлением стрелками) ---------- */
$$('[data-tabs]').forEach((box) => {
  const tabs = $$('[role="tab"]', box);
  const select = (tab, focus = false) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (e.key in map) { e.preventDefault(); select(tabs[(map[e.key] + tabs.length) % tabs.length], true); }
    });
  });
});

/* ---------- 8. Аккордеон ---------- */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.acc__btn'); if (!btn) return;
  const open = btn.getAttribute('aria-expanded') === 'true';
  btn.setAttribute('aria-expanded', String(!open));
  document.getElementById(btn.getAttribute('aria-controls')).hidden = open;
});

/* ---------- 9. Мини-тесты ---------- */
document.addEventListener('click', (e) => {
  const opt = e.target.closest('.quiz__opt'); if (!opt || opt.disabled) return;
  const q = opt.closest('.quiz__q');
  const ok = opt.dataset.correct === '1';
  $$('.quiz__opt', q).forEach((b) => { b.disabled = true; if (b.dataset.correct === '1') b.classList.add('is-ok'); });
  if (!ok) opt.classList.add('is-bad');
  const fb = $('.quiz__fb', q);
  fb.textContent = ok ? 'Верно! 🎉' : 'Неверно. Правильный ответ подсвечен.';
  fb.style.color = ok ? 'var(--ok)' : 'var(--bad)';
  const quiz = q.closest('.quiz');
  if (quiz && quiz.dataset.final) {
    const total = $$('.quiz__opt.is-ok', quiz).filter((b) => !b.disabled || true).length;
    const right = $$('.quiz__q', quiz).filter((x) => $('.quiz__opt.is-ok', x) && !$('.quiz__opt.is-bad', x) && $$('.quiz__opt', x).every((b) => b.disabled)).length;
    $('.quiz__sc', quiz).textContent = right;
    void total;
  }
});

/* ---------- 10. Лайки тем (localStorage) ---------- */
const likes = store.get('likes', {});
$$('.like').forEach((btn) => {
  const id = btn.dataset.like, n = $('.like__n', btn), ico = $('.like__ico', btn);
  const paint = () => { const on = !!likes[id]; btn.setAttribute('aria-pressed', String(on)); ico.textContent = on ? '♥' : '♡'; n.textContent = on ? 1 : 0; };
  paint();
  btn.addEventListener('click', () => { likes[id] = !likes[id]; store.set('likes', likes); paint(); });
});

/* ---------- 11. Счётчик посещений и дата обновления ---------- */
let visits = store.get('visits', 0);
try { if (!sessionStorage.getItem('srs12.session')) { visits += 1; store.set('visits', visits); sessionStorage.setItem('srs12.session', '1'); } } catch { visits = Math.max(visits, 1); }
$('#visits').textContent = Math.max(visits, 1);
const upd = new Date(document.lastModified);
const updated = $('#updated');
updated.textContent = upd.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
updated.dateTime = upd.toISOString().slice(0, 10);
$('#ftYear').textContent = new Date().getFullYear();

/* ---------- 12. Модальное окно ---------- */
const modal = $('#modal'), mBody = $('#modalBody'), mTitle = $('#modalTitle');
let lastFocus = null;
const openModal = (title, node) => {
  lastFocus = document.activeElement;
  mTitle.textContent = title; mBody.replaceChildren(node);
  modal.hidden = false; document.body.style.overflow = 'hidden';
  $('#modalClose').focus();
};
const closeModal = () => {
  if (modal.hidden) return;
  const v = $('video', mBody); if (v) v.pause();
  modal.hidden = true; mBody.replaceChildren(); document.body.style.overflow = '';
  if (lastFocus) lastFocus.focus();
};
$('#modalClose').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeModal(); setMenu(false); }
  if (e.key === 'Tab' && !modal.hidden) {   // ловушка фокуса
    const f = $$('button, input, textarea, select, a[href], video', modal).filter((x) => !x.disabled);
    const [first, last] = [f[0], f[f.length - 1]];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
document.addEventListener('click', (e) => {
  const img = e.target.closest('[data-open-img]');
  if (img) { const el = new Image(); el.src = img.dataset.openImg; el.alt = img.dataset.cap; openModal(img.dataset.cap, el); return; }
  const vid = e.target.closest('[data-open-video]');
  if (vid) {
    const v = (window.VIDEOS || {})[vid.dataset.openVideo]; if (!v) return;
    const el = document.createElement('video');
    el.controls = true; el.autoplay = true; el.poster = v.poster; el.src = v.src; el.setAttribute('aria-label', v.title);
    openModal(v.title, el);
  }
});

/* ---------- 13. Карусель ---------- */
(() => {
  const car = $('#carousel'); if (!car) return;
  const slides = $$('.car__slide', car), dots = $$('.car__dot', car);
  let i = 0, timer = null;
  const show = (n) => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => { s.hidden = k !== i; });
    dots.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
  };
  const play = () => { stop(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(i + 1), 5000); };
  const stop = () => { clearInterval(timer); };
  $('.car__btn--prev', car).addEventListener('click', () => show(i - 1));
  $('.car__btn--next', car).addEventListener('click', () => show(i + 1));
  dots.forEach((d, k) => d.addEventListener('click', () => show(k)));
  ['mouseenter', 'focusin'].forEach((ev) => car.addEventListener(ev, stop));
  ['mouseleave', 'focusout'].forEach((ev) => car.addEventListener(ev, play));
  car.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); });
  play();
})();

/* ---------- 14. Валидация формы обратной связи ---------- */
const setErr = (input, msg) => {
  const err = document.getElementById(input.getAttribute('aria-describedby'));
  err.textContent = msg; input.closest('.field').classList.toggle('is-bad', !!msg);
  input.setAttribute('aria-invalid', String(!!msg));
  return !msg;
};
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const rules = {
  fbName: (v) => (!v.trim() ? 'Введите имя' : v.trim().length < 2 ? 'Имя слишком короткое' : ''),
  fbMail: (v) => (!v.trim() ? 'Введите email' : !emailRe.test(v.trim()) ? 'Неверный формат email (пример: name@mail.kz)' : ''),
  fbTopic: (v) => (!v ? 'Выберите тему' : ''),
  fbMsg: (v) => (!v.trim() ? 'Напишите сообщение' : v.trim().length < 10 ? 'Минимум 10 символов' : ''),
};
const form = $('#fbForm');
const fields = Object.keys(rules).map((id) => document.getElementById(id));
fields.forEach((f) => {
  f.addEventListener('blur', () => setErr(f, rules[f.id](f.value)));
  f.addEventListener('input', () => { if (f.closest('.field').classList.contains('is-bad')) setErr(f, rules[f.id](f.value)); });
});
$('#fbMsg').addEventListener('input', (e) => { $('#cnt').textContent = `${e.target.value.length} / 500`; });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const results = fields.map((f) => setErr(f, rules[f.id](f.value)));
  const ok = $('#fbOk');
  if (results.every(Boolean)) {
    const { fbName, fbTopic } = Object.fromEntries(fields.map((f) => [f.id, f]));
    const title = fbTopic.options[fbTopic.selectedIndex].text;
    ok.textContent = `Спасибо, ${fbName.value.trim()}! Ваш вопрос по теме «${title}» принят (демо: данные никуда не отправляются).`;
    ok.hidden = false; form.reset(); $('#cnt').textContent = '0 / 500';
  } else { ok.hidden = true; fields.find((f) => f.closest('.field').classList.contains('is-bad')).focus(); }
});

/* ---------- 15. Карточка студента (редактирование + localStorage) ---------- */
const stDefault = {
  name: 'Мустакимов Исмаил', group: '2-ПВТ-25-2', course: '2 курс', spec: 'Информационные системы',
  bio: 'Интересуюсь IT: сборкой и обслуживанием компьютеров, операционными системами и веб-разработкой. Хочу уверенно настраивать ПО и находить причины неисправностей.',
  mail: 'student@example.com', git: 'https://github.com/', photo: '',
};
const paintStudent = () => {
  const s = { ...stDefault, ...store.get('student', {}) };
  const { name, group, course, spec, bio, mail, git, photo } = s;
  $('#stName').textContent = name; $('#stGroup').textContent = group; $('#stCourse').textContent = course; $('#stSpec').textContent = spec;
  $('#stBio').textContent = bio;
  const m = $('#stMail'); m.textContent = mail; m.href = `mailto:${mail}`;
  const g = $('#stGit'); g.href = /^https?:\/\//.test(git) ? git : stDefault.git;
  $('#stPhoto').src = photo || 'media/img/avatar.svg';
  $('#ftName').textContent = name; $('#ftGroup').textContent = group;
  return s;
};
paintStudent();
$('#stEdit').addEventListener('click', () => {
  const node = document.getElementById('tplEdit').content.cloneNode(true);
  const s = { ...stDefault, ...store.get('student', {}) };
  const f = $('form', node);
  const map = { eName: 'name', eGroup: 'group', eCourse: 'course', eSpec: 'spec', eBio: 'bio', eMail: 'mail', eGit: 'git' };
  Object.entries(map).forEach(([id, k]) => { $(`#${id}`, f).value = s[k]; });
  let photo = s.photo;
  $('#ePhoto', f).addEventListener('change', (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'), size = 240; c.width = c.height = size;
      const side = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      photo = c.toDataURL('image/jpeg', 0.85); URL.revokeObjectURL(url);
    };
    img.src = url;
  });
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(Object.entries(map).map(([id, k]) => [k, $(`#${id}`, f).value.trim() || stDefault[k]]));
    store.set('student', { ...data, photo }); paintStudent(); closeModal();
  });
  $('#stReset', f).addEventListener('click', () => { store.set('student', {}); paintStudent(); closeModal(); });
  openModal('Данные студента', node);
});

/* ---------- 16. Переход по хэшу при загрузке ---------- */
if (location.hash) {
  const target = document.getElementById(location.hash.slice(1));
  if (target) { target.classList.add('is-visible'); setTimeout(() => target.scrollIntoView(), 50); }
}
