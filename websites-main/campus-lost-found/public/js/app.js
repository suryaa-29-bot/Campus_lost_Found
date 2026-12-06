import { api, getUser, setSession, clearSession } from './api.js';

const $ = s => document.querySelector(s);
const app = $('#app');
const CATS = ['Electronics', 'Books', 'ID Cards', 'Keys', 'Clothing', 'Bags', 'Accessories', 'Other'];

// Escape all user-supplied text before inserting into HTML (prevents XSS)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const badge = s => `<span class="badge ${esc(s)}">${esc(s)}</span>`;
const catOptions = (sel = '') => CATS.map(c => `<option ${c === sel ? 'selected' : ''}>${c}</option>`).join('');
const img = i => esc(i.imageUrl || '/img/placeholder.svg');

function flash(msg, type = 'ok') {
  const f = $('#flash');
  f.textContent = msg; f.className = 'flash ' + type; f.hidden = false;
  clearTimeout(flash.t); flash.t = setTimeout(() => (f.hidden = true), 4000);
}

function renderNav() {
  const u = getUser();
  $('#nav').innerHTML = `<a href="#/">Home</a>` + (u
    ? `<a href="#/report">Report Item</a><a href="#/dashboard">Dashboard</a>${u.role === 'admin' ? '<a href="#/admin">Admin</a>' : ''}
       <button data-act="logout">Logout (${esc(u.name.split(' ')[0])})</button>`
    : `<a href="#/login">Login</a><a href="#/register">Register</a>`);
}

const needLogin = () => { if (!getUser()) { location.hash = '#/login'; return true; } return false; };

const card = i => `<a class="card" href="#/item/${esc(i._id)}">
  <img src="${img(i)}" alt="${esc(i.title)}" loading="lazy">
  <div class="body"><div class="row">${badge(i.type)} ${badge(i.status)}</div>
  <h3>${esc(i.title)}</h3><span class="muted">${esc(i.category)} &middot; ${esc(i.location)}</span>
  <span class="muted">${fmt(i.date)}</span></div></a>`;

/* ---------- Views ---------- */
async function home() {
  app.innerHTML = `<section class="hero"><h1>Lost something? Found something?</h1>
    <p>Report it, search the listings, and help belongings find their way home.</p></section>
    <form id="sf" class="filters" aria-label="Search items">
      <input name="q" placeholder="Search keyword" aria-label="Keyword">
      <select name="type" aria-label="Type"><option value="">Lost &amp; Found</option><option value="lost">Lost</option><option value="found">Found</option></select>
      <select name="category" aria-label="Category"><option value="">All categories</option>${catOptions()}</select>
      <input name="location" placeholder="Location / building" aria-label="Location">
      <select name="sort" aria-label="Sort"><option value="">Recently reported</option><option value="date_desc">Date: newest</option><option value="date_asc">Date: oldest</option></select>
      <button class="btn">Search</button></form>
    <div id="list" class="grid"></div>`;
  const load = async () => {
    const qs = new URLSearchParams([...new FormData($('#sf'))].filter(([, v]) => v));
    const items = await api('/items?' + qs);
    $('#list').innerHTML = items.length ? items.map(card).join('') : '<p>No items found.</p>';
  };
  $('#sf').addEventListener('submit', e => { e.preventDefault(); load().catch(err => flash(err.message, 'err')); });
  await load();
}

function authForm(kind) {
  const reg = kind === 'register';
  app.innerHTML = `<div class="panel"><h2>${reg ? 'Create account' : 'Login'}</h2>
    <form id="af" class="form" novalidate>
      ${reg ? '<label>Full name<input name="name" required minlength="2" autocomplete="name"></label>' : ''}
      <label>Email<input name="email" type="email" required autocomplete="email"></label>
      <label>Password<input name="password" type="password" required minlength="6" autocomplete="${reg ? 'new' : 'current'}-password"></label>
      <p id="msg" class="err" role="alert"></p>
      <button class="btn">${reg ? 'Register' : 'Login'}</button>
    </form></div>`;
  $('#af').addEventListener('submit', async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try {
      const { token, user } = await api(`/auth/${kind}`, { method: 'POST', body });
      setSession(token, user);
      location.hash = '#/';
      flash(`Welcome, ${user.name}!`);
    } catch (err) { $('#msg').textContent = err.message; }
  });
}

function report() {
  if (needLogin()) return;
  app.innerHTML = `<div class="panel"><h2>Report an item</h2>
    <form id="rf" class="form" enctype="multipart/form-data">
      <label>Report type<select name="type" required><option value="lost">I lost something</option><option value="found">I found something</option></select></label>
      <label>Item name<input name="title" required minlength="2" maxlength="80"></label>
      <div id="dups"></div>
      <label>Category<select name="category" required>${catOptions()}</select></label>
      <label>Description<textarea name="description" rows="3" required maxlength="500"></textarea></label>
      <label>Location<input name="location" required maxlength="80" placeholder="e.g. Library, Block A"></label>
      <label>Date<input name="date" type="date" required max="${new Date().toISOString().slice(0, 10)}"></label>
      <label>Image (optional, max 2 MB)<input name="image" type="file" accept="image/*"></label>
      <p id="msg" class="err" role="alert"></p>
      <button class="btn">Submit report</button>
    </form></div>`;
  const f = $('#rf');
  // Custom feature: duplicate-item alert
  const checkDup = async () => {
    const t = f.elements.title.value.trim();
    if (t.length < 3) { $('#dups').innerHTML = ''; return; }
    const qs = new URLSearchParams({ title: t, type: f.elements.type.value, category: f.elements.category.value });
    const list = await api('/items/duplicates?' + qs).catch(() => []);
    $('#dups').innerHTML = list.length
      ? `<div class="alert"><b>Possible matches already reported:</b><ul>${list.map(d =>
        `<li><a href="#/item/${esc(d._id)}">${esc(d.title)}</a> (${esc(d.type)}, ${esc(d.location)})</li>`).join('')}</ul></div>` : '';
  };
  ['change', 'blur'].forEach(ev => { f.elements.title.addEventListener(ev, checkDup); });
  f.elements.type.addEventListener('change', checkDup); f.elements.category.addEventListener('change', checkDup);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const it = await api('/items', { method: 'POST', form: new FormData(f) });
      flash('Report submitted'); location.hash = '#/item/' + it._id;
    } catch (err) { $('#msg').textContent = err.message; }
  });
}

async function item(id) {
  const i = await api('/items/' + id);
  const u = getUser();
  const mine = u && i.owner._id === u.id;
  const canManage = u && (mine || u.role === 'admin');
  app.innerHTML = `<div class="panel detail"><img src="${img(i)}" alt="${esc(i.title)}">
    <div><div class="row">${badge(i.type)} ${badge(i.status)}</div>
    <h2>${esc(i.title)}</h2><p>${esc(i.description)}</p>
    <p class="muted">Category: ${esc(i.category)}<br>Location: ${esc(i.location)}<br>Date: ${fmt(i.date)}<br>Reported by: ${esc(i.owner.name)}</p>
    ${canManage ? `<div class="row"><select id="st" data-act="item-status" data-id="${esc(i._id)}">${['open', 'claimed', 'returned'].map(s => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button class="btn small danger" data-act="item-delete" data-id="${esc(i._id)}">Delete</button></div>` : ''}</div></div>
    <div id="claimBox"></div>`;
  const box = $('#claimBox');
  if (u && !mine && i.status === 'open') {
    box.innerHTML = `<div class="panel"><h2>Claim this item</h2><form id="cf" class="form">
      <label>Describe proof of ownership<textarea name="message" rows="3" required minlength="5" maxlength="400"></textarea></label>
      <button class="btn">Submit claim</button></form></div>`;
    $('#cf').addEventListener('submit', async e => {
      e.preventDefault();
      try { await api('/claims', { method: 'POST', body: { itemId: id, message: e.target.message.value } }); flash('Claim submitted'); e.target.reset(); }
      catch (err) { flash(err.message, 'err'); }
    });
  } else if (!u && i.status === 'open') {
    box.innerHTML = '<div class="panel"><a href="#/login">Login</a> to claim this item.</div>';
  }
  if (canManage) {
    const claims = await api('/claims/item/' + id);
    box.innerHTML += `<div class="panel"><h2>Claims on this item</h2>${claimsTable(claims, true)}</div>`;
  }
}

function claimsTable(list, review, showItem) {
  if (!list.length) return '<p class="muted">No claims.</p>';
  return `<div class="table-wrap"><table><thead><tr>${showItem ? '<th>Item</th>' : ''}<th>Claimant</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>` +
    list.map(c => `<tr>${showItem ? `<td>${esc(c.item?.title)}</td>` : ''}<td>${esc(c.claimant?.name)}<br><span class="muted">${esc(c.claimant?.email)}</span></td>
      <td>${esc(c.message)}</td><td>${badge(c.status)}</td><td class="row">${review && c.status === 'pending'
        ? `<button class="btn small ok" data-act="claim-status" data-val="approved" data-id="${esc(c._id)}">Approve</button>
           <button class="btn small danger" data-act="claim-status" data-val="rejected" data-id="${esc(c._id)}">Reject</button>` : ''}</td></tr>`).join('') + '</tbody></table></div>';
}

const bars = (rows, total) => rows.map(([label, n]) => `<div class="bar-row"><span>${esc(label)}</span>
  <div class="bar"><i style="width:${total ? Math.round(n / total * 100) : 0}%"></i></div><b>${n}</b></div>`).join('');

async function dashboard() {
  if (needLogin()) return;
  const [items, mine, received] = await Promise.all([api('/items/mine'), api('/claims/mine'), api('/claims/received')]);
  const count = s => items.filter(i => i.status === s).length;
  app.innerHTML = `<h2>My Dashboard</h2>
    <div class="panel"><h2>My listings by status</h2>${bars([['open', count('open')], ['claimed', count('claimed')], ['returned', count('returned')]], items.length)}</div>
    <div class="panel"><h2>My listings</h2>${items.length ? `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>` +
      items.map(i => `<tr><td><a href="#/item/${esc(i._id)}">${esc(i.title)}</a></td><td>${badge(i.type)}</td>
      <td><select data-act="item-status" data-id="${esc(i._id)}">${['open', 'claimed', 'returned'].map(s => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><button class="btn small danger" data-act="item-delete" data-id="${esc(i._id)}">Delete</button></td></tr>`).join('') + '</tbody></table></div>'
      : '<p class="muted">You have not reported anything yet.</p>'}</div>
    <div class="panel"><h2>Claims on my items</h2>${claimsTable(received, true, true)}</div>
    <div class="panel"><h2>My claims</h2>${mine.length ? `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>` +
      mine.map(c => `<tr><td><a href="#/item/${esc(c.item?._id)}">${esc(c.item?.title)}</a></td><td>${esc(c.message)}</td><td>${badge(c.status)}</td>
      <td>${c.status === 'pending' ? `<button class="btn small ghost" data-act="claim-withdraw" data-id="${esc(c._id)}">Withdraw</button>` : ''}</td></tr>`).join('') + '</tbody></table></div>'
      : '<p class="muted">No claims submitted.</p>'}</div>`;
}

async function admin() {
  const u = getUser();
  if (!u) { location.hash = '#/login'; return; }
  if (u.role !== 'admin') { app.innerHTML = '<p class="err">Admins only.</p>'; return; }
  const [s, items, claims] = await Promise.all([api('/admin/stats'), api('/items?limit=100'), api('/admin/claims')]);
  const stat = (l, n) => `<div class="stat"><b>${n}</b>${l}</div>`;
  app.innerHTML = `<h2>Admin Dashboard</h2>
    <div class="stats">${stat('Items', s.totalItems)}${stat('Lost', s.lost)}${stat('Found', s.found)}${stat('Open', s.open)}${stat('Claimed', s.claimed)}${stat('Returned', s.returned)}${stat('Claims', s.totalClaims)}${stat('Pending', s.pendingClaims)}${stat('Users', s.users)}</div>
    <div class="panel"><h2>Items by category</h2>${bars(s.byCategory.map(c => [c._id, c.count]), s.totalItems)}</div>
    <div class="panel"><h2>Manage listings</h2><div class="table-wrap"><table><thead><tr><th>Item</th><th>Type</th><th>Reporter</th><th>Status</th><th></th></tr></thead><tbody>` +
    items.map(i => `<tr><td><a href="#/item/${esc(i._id)}">${esc(i.title)}</a></td><td>${badge(i.type)}</td><td>${esc(i.owner?.name)}</td>
      <td><select data-act="item-status" data-id="${esc(i._id)}">${['open', 'claimed', 'returned'].map(x => `<option ${x === i.status ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
      <td><button class="btn small danger" data-act="item-delete" data-id="${esc(i._id)}">Delete</button></td></tr>`).join('') +
    `</tbody></table></div></div><div class="panel"><h2>All claims</h2>${claimsTable(claims, true, true)}</div>`;
}

/* ---------- Event delegation for actions ---------- */
async function act(el, e) {
  const { act: a, id, val } = el.dataset;
  try {
    if (a === 'logout') { clearSession(); location.hash = '#/'; renderNav(); route(); return; }
    if (a === 'claim-status') await api('/claims/' + id, { method: 'PATCH', body: { status: val } });
    else if (a === 'claim-withdraw') await api('/claims/' + id, { method: 'DELETE' });
    else if (a === 'item-delete') { if (!confirm('Delete this listing?')) return; await api('/items/' + id, { method: 'DELETE' }); if (location.hash.startsWith('#/item/')) location.hash = '#/dashboard'; }
    else if (a === 'item-status') await api('/items/' + id, { method: 'PUT', body: { status: el.value } });
    flash('Updated'); route();
  } catch (err) { flash(err.message, 'err'); }
}
app.addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) act(b, e); });
app.addEventListener('change', e => { if (e.target.matches('select[data-act]')) act(e.target, e); });
$('#nav').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) act(b, e); });

/* ---------- Router ---------- */
const routes = { '': home, login: () => authForm('login'), register: () => authForm('register'), report, item, dashboard, admin };
async function route() {
  const [name, arg] = location.hash.slice(2).split('/');
  renderNav();
  try { await (routes[name || ''] || (() => { app.innerHTML = '<p>Page not found.</p>'; }))(arg); }
  catch (e) { app.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
window.addEventListener('hashchange', route);
route();
