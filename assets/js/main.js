// ===== عدّل هذه القيم =====
const CONFIG = {
    whatsapp: '201130870065',   // الرقم بالصيغة الدولية دون + أو أصفار البداية
    whatsappFemale: '',         // اختياري: رقم مستقل للأخوات
    founderPhoto: '',           // رابط الصورة أو data:image/...
    message: 'السلام عليكم، أود التعرف على برنامج رفيق. اسم المستخدم: '
};
// ==========================
// ==========================
const KEY = 'rafiq.v1';
const DOC_VERSION = 2; // ارفع الرقم عند تعديل الوثيقة ليُطلب من المستخدمين الموافقة من جديد
let mem = { users: {}, current: null }, persists = true;
try { mem = JSON.parse(localStorage.getItem(KEY)) || mem; } catch (e) { persists = false; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { persists = false; } }
const $ = id => document.getElementById(id);
const me = () => mem.users[mem.current];
let mode = 'signup', cleanup = null;

async function hash(pw, salt) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256);
    return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
}
function show(name, step) {
    if (cleanup) { cleanup(); cleanup = null; }
    $('app').replaceChildren($('t-' + name).content.cloneNode(true));
    document.body.classList.toggle('reading', name === 'doc');
    [...$('steps').children].forEach((li, i) => { li.classList.toggle('on', i === step); li.toggleAttribute('aria-current', i === step) });
    window.scrollTo(0, 0);
}
function route() {
    const u = me();
    if (!u) return auth();
    if (!u.accepted || u.docVersion !== DOC_VERSION) return charter();
    if (!u.contacted) return contact();
    show('end', -1);
    $('back').onclick = contact;
    $('out').onclick = () => { mem.current = null; save(); mode = 'login'; auth(); };
}
function auth() {
    show('auth', 0);
    const login = mode === 'login';
    if (Object.keys(mem.users).length) { $('swap').hidden = false; $('swap').textContent = login ? 'حساب جديد' : 'لدي حساب'; }
    $('swap').onclick = () => { mode = login ? 'signup' : 'login'; auth(); };
    if (login) { $('gset').hidden = true; $('phint').hidden = true; $('golabel').textContent = 'دخول'; $('p').autocomplete = 'current-password'; }
    if (!persists) $('err').textContent = 'متصفحك يمنع الحفظ، وستفقد بياناتك عند إغلاق الصفحة.';
    $('form').onsubmit = async e => {
        e.preventDefault();
        const name = $('u').value.trim(), id = name.toLowerCase(), pw = $('p').value, err = $('err'), g = document.querySelector('input[name=g]:checked');
        const fail = m => { err.textContent = m; $('go').disabled = false; };
        if (!/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(name)) return fail('اكتب اسم مستخدم بالإنجليزية من 3 إلى 20 خانة، يبدأ بحرف.');
        const found = Object.prototype.hasOwnProperty.call(mem.users, id) ? mem.users[id] : null;
        if (!login) {
            if (pw.length < 8) return fail('كلمة المرور أقصر من 8 خانات.');
            if (!g) return fail('اختر النوع: ذكر أو أنثى.');
            if (found) return fail('هذا الاسم مسجل في هذا المتصفح. اختر غيره أو سجّل الدخول.');
        }
        $('go').disabled = true;
        try {
            if (login) {
                if (!found || await hash(pw, found.salt) !== found.hash) return fail('اسم المستخدم أو كلمة المرور غير صحيحة.');
            } else {
                const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
                mem.users[id] = { name, gender: g.value, salt, hash: await hash(pw, salt), accepted: null, contacted: false };
            }
        } catch (x) { return fail('تعذّر تأمين كلمة المرور. افتح الموقع عبر رابط https.'); }
        mem.current = id; save(); route();
    };
}
function charter() {
    show('doc', 1);
    let max = 0;
    const update = () => {
        const r = $('text').getBoundingClientRect();
        max = Math.max(max, Math.min(1, Math.max(0, (innerHeight - r.top) / r.height)));
        const p = max >= .995 ? 100 : Math.floor(max * 100);
        const cur = [...document.querySelectorAll('#text section')].filter(s => s.getBoundingClientRect().top < innerHeight * .4).pop();
        $('chapter').textContent = cur ? cur.dataset.title : 'تقدم القراءة';
        $('bar').style.width = p + '%'; $('pct').textContent = p + '%';
        if (p === 100) { $('ok').disabled = false; $('gate').hidden = true; }
    };
    addEventListener('scroll', update, { passive: true }); addEventListener('resize', update);
    cleanup = () => { removeEventListener('scroll', update); removeEventListener('resize', update); };
    update();
    $('ok').onchange = () => $('next').disabled = !$('ok').checked;
    $('next').onclick = () => { if (!$('ok').checked) return; me().accepted = new Date().toISOString(); me().docVersion = DOC_VERSION; save(); route(); };
}
function contact() {
    show('contact', 2);
    const u = me(), n = (u.gender === 'female' && CONFIG.whatsappFemale) || CONFIG.whatsapp;
    $('who').textContent = u.name; $('num').textContent = '+' + n;
    $('wa').href = 'https://wa.me/' + n + '?text=' + encodeURIComponent(CONFIG.message + u.name);
    if (CONFIG.founderPhoto) { const i = new Image(); i.alt = 'مؤسس البرنامج'; i.src = CONFIG.founderPhoto; $('photo').replaceChildren(i); }
    const ready = () => $('done').disabled = false;
    if (u.contacted) ready();
    $('wa').addEventListener('click', ready);
    $('copy').onclick = () => {
        ready(); const sel = () => getSelection().selectAllChildren($('num'));
        try { navigator.clipboard.writeText('+' + n).then(() => $('copy').textContent = 'تم النسخ', sel); } catch (e) { sel(); }
    };
    $('done').onclick = () => { u.contacted = true; save(); route(); };
}
route();