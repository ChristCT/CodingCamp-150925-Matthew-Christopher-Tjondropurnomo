
const qs = sel => document.querySelector(sel);
const qsa = sel => Array.from(document.querySelectorAll(sel));
const fmtDate = (iso) => new Date(iso + 'T00:00:00');
const toISO = (date) => date.toISOString().slice(0,10);


const STORAGE_KEY = 'student.todo.list.v1';
/** @type {Array<{id:string, title:string, due:string, done:boolean, priority:string, created:string}>} */
let todos = [];

function load(){
  try{ todos = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch{ todos = []; }
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)); }


function validate(title, due){
  const errs = [];
  if(!title || title.trim().length < 2){ errs.push('Task must be at least 2 characters.'); }
  if(!due){ errs.push('Please select a due date.'); }

  if(due){
    const d = fmtDate(due); const today = new Date(); today.setHours(0,0,0,0);
    if(d < new Date('1900-01-01')) errs.push('Invalid date.');
  }
  return errs;
}


function render(){
  const tbody = qs('#tbody');
  tbody.innerHTML = '';

  const { list, summary } = applyCurrentFilters();
  qs('#summary').textContent = summary;

  if(list.length === 0){
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="4" class="empty">No tasks found</td>';
    tbody.appendChild(tr);
  } else {
    list
      .sort((a,b)=> a.done - b.done || fmtDate(a.due) - fmtDate(b.due) || a.title.localeCompare(b.title))
      .forEach(t => tbody.appendChild(rowFor(t)));
  }


  qs('#deleteAll').disabled = todos.length === 0;
}

function rowFor(t){
  const tr = document.createElement('tr');

  const status = computeStatus(t);
  const statusChip = `<span class="chip ${status}">${statusLabel(status)}</span>`;

  const priorityIcon = t.priority === 'high' ? '⚡' : (t.priority === 'low' ? '⬇️' : '•');

  tr.innerHTML = `
    <td>
      <div style="display:flex; align-items:center; gap:10px;">
        <input type="checkbox" aria-label="Mark complete" ${t.done ? 'checked' : ''} data-action="toggle" data-id="${t.id}">
        <div>
          <div style="font-weight:600; ${t.done ? 'text-decoration: line-through; opacity:.7;' : ''}">${priorityIcon} ${escapeHTML(t.title)}</div>
          <div class="chip ${status}" style="display:none; margin-top:6px;" data-small-chip>${statusLabel(status)}</div>
        </div>
      </div>
    </td>
    <td>${new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(fmtDate(t.due))}</td>
    <td>${statusChip}</td>
    <td class="actions">
      <button class="btn secondary" data-action="edit" data-id="${t.id}">Edit</button>
      <button class="btn danger" data-action="delete" data-id="${t.id}">Delete</button>
    </td>
  `;

  tr.addEventListener('click', onRowClick);
  return tr;
}

function statusLabel(s){
  return s === 'completed' ? 'Completed' : s === 'overdue' ? 'Overdue' : 'Active';
}

function computeStatus(t){
  if(t.done) return 'completed';
  const today = new Date(); today.setHours(0,0,0,0);
  const due = fmtDate(t.due);
  return (due < today) ? 'overdue' : 'pending';
}

function escapeHTML(str){
  return str.replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[m]));
}


function applyCurrentFilters(){
  const status = qs('#statusFilter').value;
  const dateF = qs('#dateFilter').value;
  const query = qs('#search').value.trim().toLowerCase();

  let list = todos.slice();
  if(status !== 'all'){
    list = list.filter(t => {
      const s = computeStatus(t);
      if(status === 'active') return s === 'pending';
      if(status === 'completed') return s === 'completed';
      if(status === 'overdue') return s === 'overdue';
      return true;
    });
  }
  if(dateF !== 'any'){
    const today = new Date(); today.setHours(0,0,0,0);
    const endOfWeek = new Date(today); endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));
    if(dateF === 'today') list = list.filter(t => +fmtDate(t.due) === +today);
    if(dateF === 'week')  list = list.filter(t => fmtDate(t.due) >= today && fmtDate(t.due) <= endOfWeek);
  }
  if(query){ list = list.filter(t => t.title.toLowerCase().includes(query)); }

  const total = todos.length;
  const active = todos.filter(t => !t.done).length;
  const completed = total - active;
  const summary = `${total} total · ${active} active · ${completed} completed`;
  return { list, summary };
}


qs('#todoForm').addEventListener('submit', (e)=>{
  e.preventDefault();
  const title = qs('#task').value.trim();
  const due = qs('#due').value;
  const priority = qs('#priority').value;
  const errs = validate(title, due);
  const errBox = qs('#errors');
  errBox.textContent = '';
  if(errs.length){ errBox.textContent = '• ' + errs.join(' • '); return; }

  const item = { id: String(Date.now()), title, due, done:false, priority, created: toISO(new Date()) };
  todos.push(item);
  save();
  qs('#task').value = '';

  render();
  qs('#task').focus();
});

function onRowClick(e){
  const btn = e.target.closest('[data-action]');
  if(!btn) return;
  const id = btn.getAttribute('data-id');
  const action = btn.getAttribute('data-action');

  if(action === 'toggle'){
    const t = todos.find(t => t.id === id);
    if(t){ t.done = !t.done; save(); render(); }
    return;
  }
  if(action === 'delete'){
    todos = todos.filter(t => t.id !== id); save(); render();
    return;
  }
  if(action === 'edit'){
    const t = todos.find(t => t.id === id);
    if(!t) return;
    const newTitle = prompt('Edit task title:', t.title);
    if(newTitle && newTitle.trim().length >= 2){ t.title = newTitle.trim(); save(); render(); }
    return;
  }
}


qs('#deleteAll').addEventListener('click', ()=>{
  if(!todos.length) return;
  if(confirm('Delete ALL tasks? This cannot be undone.')){
    todos = []; save(); render();
  }
});


const reRender = () => render();
qs('#applyFilters').addEventListener('click', reRender);
qsa('#statusFilter, #dateFilter').forEach(el => el.addEventListener('change', reRender));
qs('#search').addEventListener('input', reRender);
qs('#clearFilters').addEventListener('click', ()=>{
  qs('#statusFilter').value = 'all';
  qs('#dateFilter').value = 'any';
  qs('#search').value = '';
  render();
});


(function init(){

  const todayISO = toISO(new Date());
  qs('#due').value = todayISO;
  load();
  render();
})();
A