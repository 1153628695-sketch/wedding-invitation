'use strict';
/* ============ 婚礼请柬工坊 · 逻辑 ============ */

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

/* ---------------- 默认数据（参考图同款内容） ---------------- */
const DEFAULT_STATE = {
  theme: 'jindian',
  fontScale: 1,
  wm: true,
  arch: false,
  photo: null,          // { dataUrl, w, h }
  photoScale: 1.15,
  photoPos: 50,
  photoBright: 100,
  bg: null,             // dataUrl
  topEn: 'WELCOME TO THE WEDDING',
  titleA: '执子之手',
  titleB: '与子偕老',
  xiChar: '囍',
  inviteLine: '诚邀您来参加',
  groom: '夏仟叙',
  bride: '林喜棠',
  eventName: '结婚典礼',
  banquetLine: '敬备喜筵 恭候光临',
  solarDate: '2026-05-20',
  lunarText: '',
  timeStr: 'PM12:00',
  hotel: '富华酒店',
  hall: '如意厅',
  address: '广州市颐和区长青大道299号',
  signoff: '夏父 夏母夫妇敬邀',
  mapLink: '113.3200, 23.1300',
  mapLabel: '点击查看地图 · 一键导航'
};

const STORAGE_KEY = 'wedding-invitation-v1';
let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return Object.assign({}, DEFAULT_STATE, JSON.parse(raw));
  } catch (e) { /* ignore */ }
  return Object.assign({}, DEFAULT_STATE);
}

let saveTimer = null;
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* quota */ }
}
function debounceSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 400);
}

function setState(patch) {
  Object.assign(state, patch);
  render();
  debounceSave();
}

/* ---------------- 农历 / 星期 换算 ---------------- */
const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const MONTH_CN = ['', '正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '腊月'];

function dayCn(n) {
  const t = '一二三四五六七八九';
  if (n === 10) return '初十';
  if (n === 20) return '二十';
  if (n === 30) return '三十';
  if (n < 10) return '初' + t[n - 1];
  if (n < 20) return '十' + t[n - 11];
  if (n < 30) return '廿' + t[n - 21];
  return '三十' + t[n - 31];
}

function autoLunar(date) {
  try {
    const f = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' });
    const parts = f.formatToParts(date);
    const get = t => (parts.find(x => x.type === t) || {}).value || '';
    let yv = get('year'), mv = get('month'), dv = get('day');
    let gz = (yv.match(new RegExp('[' + GAN + '][' + ZHI + ']')) || [''])[0];
    if (!gz) gz = (get('yearName').match(new RegExp('[' + GAN + '][' + ZHI + ']')) || [''])[0];
    if (!gz) gz = GAN[(date.getFullYear() - 4) % 10] + ZHI[(date.getFullYear() - 4) % 12];
    mv = mv.replace('月', '');
    if (/^\d+$/.test(mv)) mv = MONTH_CN[+mv] || mv;
    dv = dv.replace('日', '');
    if (/^\d+$/.test(dv)) dv = dayCn(+dv);
    return gz + '年' + mv + dv;
  } catch (e) {
    return null;
  }
}

function parseSolar(v) {
  const p = String(v).split('-').map(Number);
  const date = new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  return { y: p[0], m: p[1] || 1, d: p[2] || 1, date };
}

const pad = n => String(n).padStart(2, '0');

/* ---------------- 渲染 ---------------- */
const TEXT_FIELDS = ['topEn', 'titleA', 'titleB', 'xiChar', 'inviteLine', 'groom', 'bride',
  'eventName', 'banquetLine', 'timeStr', 'hotel', 'hall', 'address', 'signoff', 'mapLabel'];

function render() {
  const card = $('#card');
  card.dataset.theme = state.theme;
  card.style.setProperty('--fontScale', state.fontScale);
  card.classList.toggle('no-wm', !state.wm);
  $('#xiWatermark').textContent = state.xiChar || '囍';

  TEXT_FIELDS.forEach(k => {
    const el = document.getElementById(k);
    if (el) el.textContent = state[k] != null ? state[k] : '';
  });

  // 公历日期 + 星期
  const d = parseSolar(state.solarDate);
  $('#solarText').textContent = d.y + '年' + pad(d.m) + '月' + pad(d.d) + '日';
  $('#weekday').textContent = '星期' + '日一二三四五六'[d.date.getDay()];
  $('#lunarText').textContent = state.lunarText || autoLunar(d.date) || '—';

  // 输入控件回填
  $('#solarDate').value = state.solarDate;
  $('#lunarInput').value = state.lunarText;
  $('#fontScale').value = state.fontScale;
  $('#wm').checked = state.wm;
  $('#arch').checked = state.arch;
  $('#photoScale').value = state.photoScale;
  $('#photoPos').value = state.photoPos;
  $('#photoBright').value = state.photoBright;
  $('#mapLink').value = state.mapLink;
  $$('[data-field]').forEach(inp => {
    const v = state[inp.dataset.field];
    inp.value = v != null ? v : '';
  });
  $$('.theme-btn').forEach(b => b.classList.toggle('active', b.dataset.theme === state.theme));

  $('#photoFrame').classList.toggle('arch', state.arch);
  renderPhoto();
  renderBg();
  renderMap();
}

/* ---------------- 照片（背景定位方式，导出兼容） ---------------- */
function renderPhoto() {
  const box = $('#photoImg');
  const empty = $('#photoEmpty');
  if (state.photo) {
    box.classList.add('has-photo');
    empty.classList.add('hide');
    const w = box.clientWidth || 1, h = box.clientHeight || 1;
    const iw = state.photo.w, ih = state.photo.h;
    if (iw && ih) {
      let dw, dh;
      const ar = iw / ih, bar = w / h;
      if (bar >= ar) { dw = w; dh = w / ar; }
      else { dh = h; dw = h * ar; }
      const z = +state.photoScale || 1;
      dw *= z; dh *= z;
      const px = (w - dw) / 2;
      const py = (h - dh) * ((+state.photoPos || 0) / 100);
      box.style.backgroundImage = 'url("' + state.photo.dataUrl + '")';
      box.style.backgroundSize = dw + 'px ' + dh + 'px';
      box.style.backgroundPosition = px + 'px ' + py + 'px';
    }
  } else {
    box.classList.remove('has-photo');
    box.style.backgroundImage = '';
    empty.classList.remove('hide');
  }
  box.style.filter = 'brightness(' + (state.photoBright / 100) + ')';
}

function renderBg() {
  const inner = $('#cardInner');
  if (state.bg) {
    inner.style.backgroundImage =
      'linear-gradient(rgba(255,248,230,.08), rgba(255,248,230,.16)), url("' + state.bg + '")';
    inner.style.backgroundSize = 'auto, cover';
  } else {
    inner.style.backgroundImage = '';
    inner.style.backgroundSize = '';
  }
}

/* ---------------- 地图链接 ---------------- */
function resolveMapLink() {
  const raw = String(state.mapLink || '').trim();
  if (!raw) return null;
  const m = raw.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,，]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (m) {
    const lng = +m[1], lat = +m[2];
    return 'https://uri.amap.com/marker?position=' + lng + ',' + lat +
      '&name=' + encodeURIComponent(state.hotel || '婚礼地点') + '&callnative=1';
  }
  return /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
}

function renderMap() {
  const url = resolveMapLink();
  const btn = $('#mapBtn');
  if (url) { btn.href = url; btn.style.display = ''; }
  else btn.style.display = 'none';
  const test = $('#mapTest');
  if (url) { test.href = url; test.hidden = false; }
  else test.hidden = true;
  $('#mapHint').textContent = url
    ? '当前解析为：' + url
    : '粘贴高德 / 百度 / 腾讯地图分享链接；或直接填「经度,纬度」，自动生成高德导航链接。';
}

/* ---------------- 图片读取 / 压缩 ---------------- */
function fileToDataURL(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * s));
      const h = Math.max(1, Math.round(img.naturalHeight * s));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve({ dataUrl: cv.toDataURL('image/jpeg', quality), w, h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('load fail')); };
    img.src = url;
  });
}

function applyPhotoFile(file, kind) {
  if (!file) return;
  if (!/^image\//.test(file.type)) { alert('请选择图片文件（JPG / PNG）'); return; }
  fileToDataURL(file, 1600, 0.88)
    .then(r => setState(kind === 'photo' ? { photo: r } : { bg: r.dataUrl }))
    .catch(() => alert('图片读取失败，请换一张试试'));
}

function setupDrop(zone, kind) {
  ['dragenter', 'dragover'].forEach(ev =>
    zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev =>
    zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', e => applyPhotoFile(e.dataTransfer.files && e.dataTransfer.files[0], kind));
}

/* ---------------- 导出 ---------------- */
const isWeChat = /MicroMessenger/i.test(navigator.userAgent);

let h2cPromise = null;
function ensureHtml2Canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  if (h2cPromise) return h2cPromise;
  h2cPromise = new Promise((resolve, reject) => {
    const urls = [
      'https://registry.npmmirror.com/html2canvas/1.4.1/files/dist/html2canvas.min.js',
      'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
      'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js'
    ];
    const tryLoad = i => {
      if (i >= urls.length) return reject(new Error('cdn load failed'));
      const s = document.createElement('script');
      s.src = urls[i];
      s.onload = () => window.html2canvas ? resolve(window.html2canvas) : tryLoad(i + 1);
      s.onerror = () => { s.remove(); tryLoad(i + 1); };
      document.head.appendChild(s);
    };
    tryLoad(0);
  });
  return h2cPromise;
}

function showOverlay(dataUrl, tip) {
  $('#overlayImg').src = dataUrl;
  $('#overlayTip').textContent = tip;
  $('#imgOverlay').hidden = false;
}
function hideOverlay() { $('#imgOverlay').hidden = true; }

async function exportPNG() {
  const btns = [$('#btnExport'), $('#btnExport2')];
  const oldTexts = btns.map(b => b.textContent);
  btns.forEach(b => { b.disabled = true; b.textContent = '生成中…'; });
  try {
    const h2c = await ensureHtml2Canvas();
    const canvas = await h2c($('#card'), {
      backgroundColor: null,
      scale: isWeChat ? 2 : 3,
      useCORS: true,
      logging: false,
      onclone(doc) {
        const c = doc.getElementById('card');
        c.style.width = '480px';
      }
    });
    const dataUrl = canvas.toDataURL('image/png');
    if (isWeChat) {
      showOverlay(dataUrl, '长按图片 → 保存到相册，就可以发给亲友啦');
    } else {
      const a = document.createElement('a');
      a.download = '结婚请柬_' + (state.groom || '新郎') + '_' + (state.bride || '新娘') + '.png';
      a.href = dataUrl;
      a.click();
    }
  } catch (err) {
    alert(isWeChat
      ? '生成图片失败（需要联网加载绘图组件）。请检查网络后重试。'
      : '生成图片失败（下载绘图组件需要联网）。\n您可以改用「打印 / 另存为 PDF」导出，效果同样清晰。');
  } finally {
    btns.forEach((b, i) => { b.disabled = false; b.textContent = oldTexts[i]; });
  }
}

/* ---------------- 事件绑定 ---------------- */
function bind() {
  // 微信内置浏览器：不能下载文件，改为「长按保存」，并隐藏打印按钮
  if (isWeChat) {
    $('#btnPrint').style.display = 'none';
    $('#btnPrint2').style.display = 'none';
    $('#btnExport').textContent = '🖼 生成图片';
    $('#btnExport2').textContent = '🖼 生成高清图片（长按保存到相册）';
  }
  $('#imgOverlay').addEventListener('click', e => { if (e.target === $('#imgOverlay')) hideOverlay(); });
  $('#overlayClose').onclick = hideOverlay;

  $('#btnExport').onclick = exportPNG;
  $('#btnExport2').onclick = exportPNG;
  $('#btnPrint').onclick = () => window.print();
  $('#btnPrint2').onclick = () => window.print();

  $('#btnReset').onclick = () => {
    if (confirm('确定恢复默认内容吗？当前修改将被清除。')) {
      state = Object.assign({}, DEFAULT_STATE);
      saveState();
      render();
    }
  };

  $$('.theme-btn').forEach(b => { b.onclick = () => setState({ theme: b.dataset.theme }); });
  $('#fontScale').oninput = e => setState({ fontScale: +e.target.value });
  $('#wm').onchange = e => setState({ wm: e.target.checked });
  $('#arch').onchange = e => setState({ arch: e.target.checked });

  $('#solarDate').onchange = e => {
    const auto = autoLunar(parseSolar(e.target.value).date);
    setState({ solarDate: e.target.value, lunarText: auto || '', lunarManual: false });
  };
  $('#lunarInput').oninput = e => setState({ lunarText: e.target.value, lunarManual: true });
  $('#mapLink').oninput = e => setState({ mapLink: e.target.value });

  $('#photoScale').oninput = e => setState({ photoScale: +e.target.value });
  $('#photoPos').oninput = e => setState({ photoPos: +e.target.value });
  $('#photoBright').oninput = e => setState({ photoBright: +e.target.value });
  $('#btnRemovePhoto').onclick = () => setState({ photo: null });
  $('#btnRemoveBg').onclick = () => setState({ bg: null });

  $$('[data-field]').forEach(inp => {
    inp.addEventListener('input', () => setState({ [inp.dataset.field]: inp.value }));
  });

  // 上传
  setupDrop($('#dropzone'), 'photo');
  setupDrop($('#dropzoneBg'), 'bg');
  $('#dropzone').onclick = () => $('#filePhoto').click();
  $('#dropzoneBg').onclick = () => $('#fileBg').click();
  $('#filePhoto').onchange = e => { applyPhotoFile(e.target.files[0], 'photo'); e.target.value = ''; };
  $('#fileBg').onchange = e => { applyPhotoFile(e.target.files[0], 'bg'); e.target.value = ''; };
  $('#photoFrame').onclick = () => $('#filePhoto').click();

  // 照片框尺寸变化时重新计算
  if (window.ResizeObserver) {
    new ResizeObserver(() => renderPhoto()).observe($('#photoImg'));
  }
  window.addEventListener('resize', renderPhoto);
  window.addEventListener('beforeunload', saveState);
}

/* ---------------- 启动 ---------------- */
bind();
render();
