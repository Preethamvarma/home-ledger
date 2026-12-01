/* Home Ledger — private offline-only household ledger. No cloud, login, or analytics. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const EXPENSE=['Household','Groceries','DMart','Junk Food','Non Veg','Beers','Vegetables & Fruits','Milk & Dairy','Rent','Electricity','Water & Gas','Transport','Fuel','Medical','Education','Shopping','Entertainment','Mobile & Internet','Subscriptions','Family','Other Expense'];
const INCOME=['Salary','Business Income','Allowance','Cash Received','Reimbursement','Refund','Gift','Interest','Opening Balance','Other Receipt'];
const C={Household:'#2f9983',Groceries:'#57bb9c',DMart:'#73a9e1','Junk Food':'#e8a067','Non Veg':'#e77d76',Beers:'#bc91c3','Vegetables & Fruits':'#89bf78','Milk & Dairy':'#81abb4',Rent:'#8a9dd0',Electricity:'#d1ac6f','Water & Gas':'#6ab0c9',Transport:'#90ae79',Fuel:'#d98c6d',Medical:'#cb818f',Education:'#9e9dd6',Shopping:'#e7b16e',Entertainment:'#7da5c0','Mobile & Internet':'#97a9b6',Subscriptions:'#b4abc1',Family:'#75bba8','Other Expense':'#9fb1ab'};
const PALETTE=['#319f85','#e4a06c','#759bc8','#b9a1cd','#8eaf7a','#d57a75','#58bdb3','#bd9f83'];
const KEY='home-ledger-prefs-v1';
const defaultPrefs=()=>({budgets:{},expenseExtras:[],incomeExtras:[],updatedAt:new Date().toISOString()});
let state={db:null,entries:[],prefs:loadPrefs(),view:'dashboard',period:'month',anchor:localDay(),editingId:null,selectedFile:null,removeFile:false,deleteId:null,toastTimer:null,pendingObjURL:null};
function localDay(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function localMonth(){return localDay().slice(0,7);}
function parseLocal(iso){const [y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d);}
function dateKey(d){return localDay(d);}
function addPeriod(d,kind,n){
 const out=new Date(d.getFullYear(),d.getMonth(),d.getDate());
 if(kind==='week'){out.setDate(out.getDate()+7*n);return out;}
 const y=out.getFullYear(),m=out.getMonth(),day=out.getDate();
 if(kind==='month')return new Date(y,m+n,Math.min(day,new Date(y,m+n+1,0).getDate()));
 if(kind==='half')return new Date(y,m+6*n,Math.min(day,new Date(y,m+6*n+1,0).getDate()));
 if(kind==='year')return new Date(y+n,m,Math.min(day,new Date(y+n,m+1,0).getDate()));
 return out;
}
function periodWindow(anchor=state.anchor,kind=state.period){
  if(kind==='all')return {start:'0000-01-01',end:'9999-12-31',label:'All time'};
  const d=parseLocal(anchor);let start,end,label;
  if(kind==='week'){const offset=(d.getDay()+6)%7;start=new Date(d.getFullYear(),d.getMonth(),d.getDate()-offset);end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+7);label=`${formatDate(dateKey(start))} – ${formatDate(dateKey(new Date(end.getFullYear(),end.getMonth(),end.getDate()-1)))}`;}
  else if(kind==='month'){start=new Date(d.getFullYear(),d.getMonth(),1);end=new Date(d.getFullYear(),d.getMonth()+1,1);label=formatMonth(dateKey(start).slice(0,7));}
  else if(kind==='half'){const h=d.getMonth()<6?0:6;start=new Date(d.getFullYear(),h,1);end=new Date(d.getFullYear(),h+6,1);label=`${h===0?'Jan – Jun':'Jul – Dec'} ${d.getFullYear()}`;}
  else{start=new Date(d.getFullYear(),0,1);end=new Date(d.getFullYear()+1,0,1);label=`Jan – Dec ${d.getFullYear()}`;}
  return {start:dateKey(start),end:dateKey(end),label};
}
function inWindow(list,w){return list.filter(x=>x.entry_date>=w.start&&x.entry_date<w.end);}
function periodEntries(){return inWindow(active(),periodWindow());}
function previousEntries(){return inWindow(active(),periodWindow(dateKey(addPeriod(parseLocal(state.anchor),state.period,-1)),state.period));}
function setPeriod(next){state.period=next;render();}
function shiftPeriod(delta){if(state.period==='all')return;state.anchor=dateKey(addPeriod(parseLocal(state.anchor),state.period,delta));render();}
function periodUI(){const win=periodWindow();document.querySelectorAll('[data-period]').forEach(b=>{b.classList.toggle('active',b.dataset.period===state.period);b.setAttribute('aria-pressed',String(b.dataset.period===state.period));});['periodLabel','insightPeriodLabel'].forEach(id=>{const el=$(id);if(el)el.textContent=win.label;});['periodAnchor','insightAnchor'].forEach(id=>{const el=$(id);if(el){el.value=state.anchor;el.disabled=state.period==='all';}});document.querySelectorAll('[data-shift]').forEach(b=>b.disabled=state.period==='all');}
function monthBuckets(items,months){return months.map(d=>{const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return {label:new Intl.DateTimeFormat('en-IN',{month:'short'}).format(d),value:sum(items.filter(x=>x.entry_date.startsWith(key)))};});}
function trendBuckets(items){const kind=state.period,w=periodWindow(),start=parseLocal(w.start);if(kind==='week'){return Array.from({length:7},(_,i)=>{const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),key=dateKey(d);return {label:new Intl.DateTimeFormat('en-IN',{weekday:'short'}).format(d),value:sum(items.filter(x=>x.entry_date===key))};});}
 if(kind==='month'){const end=parseLocal(w.end),arr=[];let d=new Date(start);for(let i=0;d<end;i++){const next=new Date(d.getFullYear(),d.getMonth(),d.getDate()+7),from=dateKey(d),to=dateKey(next>end?end:next);arr.push({label:`W${i+1}`,value:sum(items.filter(x=>x.entry_date>=from&&x.entry_date<to))});d=next;}return arr;}
 if(kind==='half'){return monthBuckets(items,Array.from({length:6},(_,i)=>new Date(start.getFullYear(),start.getMonth()+i,1)));}
 if(kind==='year'){return monthBuckets(items,Array.from({length:12},(_,i)=>new Date(start.getFullYear(),i,1)));}
 const latest=active().length?active().map(x=>x.entry_date).sort().at(-1):localDay();const d=parseLocal(latest);return monthBuckets(items,Array.from({length:12},(_,i)=>new Date(d.getFullYear(),d.getMonth()-11+i,1)));
}
function currency(paise){const n=(Number(paise)||0)/100;return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:n%1?2:0}).format(n);}
function shortCurrency(paise){const r=(Number(paise)||0)/100;return r>=1e5?'₹'+(r/1e5).toFixed(r>=1e6?1:2)+'L':r>=1e3?'₹'+(r/1e3).toFixed(r>=1e4?0:1)+'k':currency(paise);}
function plainRupees(paise){return ((Number(paise)||0)/100).toFixed(2);}
function amountToPaise(value){const v=String(value).trim();if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(v))throw Error('Enter a valid amount greater than zero (up to 2 decimal places).');const p=Math.round(Number(v)*100);if(p<1)throw Error('Amount must be greater than zero.');return p;}
function formatDate(value){if(!value)return '—';const [y,m,d]=value.split('-').map(Number);if(!y||!m||!d)return value;return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(new Date(y,m-1,d));}
function formatMonth(value){const [y,m]=value.split('-').map(Number);return new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric'}).format(new Date(y,m-1,1));}
function esc(x){return String(x??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));}
function sum(items){return items.reduce((total,entry)=>total+Number(entry.amount_paise||0),0);}
function expensesInMonth(m){return active().filter(x=>x.kind==='expense'&&x.entry_date.startsWith(m));}
function incomesInMonth(m){return active().filter(x=>x.kind==='income'&&x.entry_date.startsWith(m));}
function active(){return state.entries.filter(x=>!x.deleted);}
function categories(type){const all=type==='expense'?EXPENSE:INCOME,extra=type==='expense'?state.prefs.expenseExtras:state.prefs.incomeExtras;return [...new Set([...all,...extra])];}
function catColor(c,i=0){return C[c]||PALETTE[i%PALETTE.length];}
function grouped(items,key){const out=new Map();items.forEach(x=>{const k=x[key]||'Other';out.set(k,(out.get(k)||0)+x.amount_paise);});return [...out.entries()].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);}
function loadPrefs(){try{const data=JSON.parse(localStorage.getItem(KEY));return {...defaultPrefs(),...data,budgets:{...defaultPrefs().budgets,...(data?.budgets||{})}};}catch{return defaultPrefs();}}
function storePrefs(){state.prefs.updatedAt=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(state.prefs));}
function toast(message,error=false){const el=$('notification');el.textContent=message;el.hidden=false;el.classList.toggle('error',error);clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.hidden=true,4600);}
function uuid(){return crypto.randomUUID?crypto.randomUUID():`tx-${Date.now()}-${Math.random().toString(36).slice(2)}`;}
function dbRequest(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('home-ledger-db',1);req.onupgradeneeded=()=>{const db=req.result;db.createObjectStore('entries',{keyPath:'id'});db.createObjectStore('media',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function storeCall(name,mode,fn){return new Promise((resolve,reject)=>{const tx=state.db.transaction(name,mode),st=tx.objectStore(name);let result;try{result=fn(st);}catch(err){reject(err);return;}tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);});}
async function readAll(name){return await dbRequest(state.db.transaction(name,'readonly').objectStore(name).getAll());}
async function putEntry(x){await storeCall('entries','readwrite',st=>st.put(x));const idx=state.entries.findIndex(y=>y.id===x.id);if(idx>=0)state.entries[idx]=x;else state.entries.push(x);}
async function getMedia(id){return dbRequest(state.db.transaction('media','readonly').objectStore('media').get(id));}
async function putMedia(id,blob,name){await storeCall('media','readwrite',st=>st.put({id,blob,name,mime:blob.type||'application/octet-stream'}));}
async function deleteMedia(id){await storeCall('media','readwrite',st=>st.delete(id));}
function buttonBusy(el,busy,label){if(!el)return;el.disabled=busy;if(label)el.textContent=label;}
function render(){renderNav();renderDashboard();renderTransactions();renderInsights();renderSettings();}
function renderNav(){document.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===state.view));document.querySelectorAll('.view').forEach(el=>el.classList.toggle('active',el.id===state.view+'View'));$('pageTitle').textContent=({dashboard:'Dashboard',transactions:'Transactions',insights:'Spending insights',settings:'Settings & backup'})[state.view];}
function navigate(name){state.view=name;render();window.scrollTo({top:0,behavior:'auto'});}
function fillCategoryOptions(selectId,type,chosen){const sel=$(selectId);if(!sel)return;const names=categories(type);sel.innerHTML=names.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');sel.value=names.includes(chosen)?chosen:names[0];}
function updateTypeRadio(group,selectId){document.querySelectorAll(`input[name="${group}"]`).forEach(r=>r.addEventListener('change',()=>fillCategoryOptions(selectId,r.value)));}
function renderDashboard(){
 const selected=periodEntries(),inc=selected.filter(x=>x.kind==='income'),out=selected.filter(x=>x.kind==='expense'),all=active();
 const net=sum(all.filter(x=>x.kind==='income'))-sum(all.filter(x=>x.kind==='expense'));
 $('netBalance').textContent=(net<0?'-':'')+currency(Math.abs(net));
 $('monthIncome').textContent=currency(sum(inc));$('monthExpense').textContent=currency(sum(out));
 $('incomePeriod').textContent=$('expensePeriod').textContent=periodWindow().label;
 periodUI();
 const previous=previousEntries().filter(x=>x.kind==='expense'),pSpend=sum(previous),diff=sum(out)-pSpend;
 $('periodNet').textContent=(sum(inc)-sum(out)<0?'-':'')+currency(Math.abs(sum(inc)-sum(out)));
 $('periodCompare').textContent=state.period==='all'?'Full spending history':pSpend===0?'No expenses in the previous period':`${diff>0?'▲ ':diff<0?'▼ ':''}${pSpend?Math.round(Math.abs(diff)/pSpend*100):0}% ${diff>0?'higher':diff<0?'lower':'unchanged'} spending vs previous period`;
 $('periodCompare').className=diff>0?'compare-up':diff<0?'compare-down':'';
 const cat=grouped(out,'category'),total=sum(out);
 $('donutTotal').textContent=shortCurrency(total);
 if(cat.length){let from=0;const stops=cat.map((x,i)=>{const p=x.value/total*100,s=`${catColor(x.name,i)} ${from.toFixed(2)}% ${(from+p).toFixed(2)}%`;from+=p;return s;});$('categoryDonut').style.background=`conic-gradient(${stops.join(',')})`;}else $('categoryDonut').style.background='#e9efed';
 $('categoryLegend').innerHTML=cat.length?cat.slice(0,5).map((x,i)=>`<div class="legend-row"><span class="legend-swatch" style="background:${catColor(x.name,i)}"></span><span class="legend-text" title="${esc(x.name)}">${esc(x.name)}</span><span class="legend-value">${Math.round(x.value/total*100)}%</span></div>`).join(''):'<p class="legend-empty">Add an expense to see which categories use the most money.</p>';
 $('topCategoryNote').textContent=cat[0]?`Biggest expense: ${cat[0].name} (${Math.round(cat[0].value/total*100)}%)`:'No expense data for this period.';
 const recent=[...all].sort((a,b)=>b.entry_date.localeCompare(a.entry_date)||b.created_at.localeCompare(a.created_at)).slice(0,5);$('recentList').innerHTML=recent.length?recent.map(txMarkup).join(''):emptyMarkup('Your latest entries will appear here.');
 renderBudgetPreview(expensesInMonth(localMonth()));
}
function renderBudgetPreview(out){let rows=Object.entries(state.prefs.budgets).filter(([c,b])=>Number(b)>0).map(([category,limit])=>({category,limit:Math.round(Number(limit)*100),spent:sum(out.filter(x=>x.category===category))})).sort((a,b)=>b.spent/b.limit-a.spent/a.limit).slice(0,4);$('budgetPreview').innerHTML=rows.length?rows.map(x=>{const p=x.spent/x.limit*100;return `<div class="budget-row"><div class="budget-header"><span>${esc(x.category)}</span><small>${shortCurrency(x.spent)} / ${shortCurrency(x.limit)}</small></div><div class="track"><div class="fill ${p>=100?'over':p>=80?'warning':''}" style="width:${Math.min(p,100)}%"></div></div></div>`;}).join('')+'<div class="budget-note">Budgets are optional monthly spending limits. Set or edit them in Settings.</div>':'<div class="empty-state">No budgets set yet.</div>';}
function txMarkup(x){const income=x.kind==='income',symbol=income?'↙':'↗',hasReceipt=x.receipt_path||x.has_local_receipt;return `<div class="txn-row" data-id="${esc(x.id)}"><div class="txn-icon ${income?'income':''}">${symbol}</div><div class="txn-main"><strong>${esc(x.merchant||x.note||x.category)}</strong><small>${esc(x.category)} · ${formatDate(x.entry_date)} · ${esc(x.payment_mode)}${hasReceipt?' · 📎 Bill':''}</small></div><div class="txn-money ${income?'income':'expense'}">${income?'+':'−'}${currency(x.amount_paise)}</div><div class="txn-actions"><button type="button" class="icon-btn" title="Edit entry" aria-label="Edit entry" data-action="edit" data-id="${esc(x.id)}">✎</button>${hasReceipt?`<button type="button" class="icon-btn" title="View bill" aria-label="View bill" data-action="receipt" data-id="${esc(x.id)}">▧</button>`:''}<button type="button" class="icon-btn text-danger" title="Delete entry" aria-label="Delete entry" data-action="delete" data-id="${esc(x.id)}">×</button></div></div>`;}
function emptyMarkup(msg){return `<div class="empty-state"><span>▤</span>${esc(msg)}</div>`;}
function renderTransactions(){const search=$('txSearch').value.trim().toLowerCase(),month=$('txMonth').value,type=$('txType').value,cat=$('txCategory').value;const cats=[...new Set(active().map(x=>x.category))].sort();$('txCategory').innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');$('txCategory').value=cats.includes(cat)?cat:'all';const items=active().filter(x=>(!month||x.entry_date.startsWith(month))&&(type==='all'||x.kind===type)&&($('txCategory').value==='all'||x.category===$('txCategory').value)&&(!search||[x.category,x.note,x.merchant,x.payment_mode,x.entry_date].join(' ').toLowerCase().includes(search))).sort((a,b)=>b.entry_date.localeCompare(a.entry_date)||b.created_at.localeCompare(a.created_at));$('txCount').textContent=`${items.length} ${items.length===1?'entry':'entries'}`;$('txTotalText').textContent=`Receipts ${currency(sum(items.filter(x=>x.kind==='income')))} · Spent ${currency(sum(items.filter(x=>x.kind==='expense')))}`;$('transactionsList').innerHTML=items.length?items.map(txMarkup).join(''):emptyMarkup('No transactions match these filters.');}
function renderInsights(){
 const all=periodEntries(),out=all.filter(x=>x.kind==='expense'),c=grouped(out,'category'),total=sum(out),top=c[0];periodUI();
 $('biggestCategory').textContent=top?.name||'—';$('biggestCategoryAmount').textContent=top?`${currency(top.value)} · ${Math.round(top.value/total*100)}% of spending`:'No expenses yet';
 $('insightSpend').textContent=currency(total);$('insightTransactions').textContent=`${out.length} expense ${out.length===1?'entry':'entries'}`;
 $('averageExpense').textContent=currency(out.length?Math.round(total/out.length):0);
 $('categoryRanking').innerHTML=c.length?c.map((x,i)=>`<div class="rank-row"><div class="rank-head"><strong>${i+1}. ${esc(x.name)}</strong><span>${currency(x.value)} <small style="color:#9aabaa">(${Math.round(x.value/total*100)}%)</small></span></div><div class="rank-bar"><div style="width:${x.value/c[0].value*100}%;background:${catColor(x.name,i)}"></div></div></div>`).join(''):emptyMarkup('Record expenses to view the ranking.');
 const buckets=trendBuckets(out),max=Math.max(...buckets.map(x=>x.value),100),latest=buckets.length-1;
 $('trendChart').innerHTML=buckets.map((x,i)=>`<div class="trend-item"><div class="trend-value">${x.value?shortCurrency(x.value):''}</div><div class="trend-bar ${i===latest?'latest':''}" style="height:${Math.max(x.value/max*135,3)}px"></div><div class="trend-label">${x.label}</div></div>`).join('');
 $('trendCaption').textContent=`${periodWindow().label} · ${state.period==='week'?'daily':state.period==='month'?'weekly':'monthly'} expenses`;
 const pm=grouped(out,'payment_mode');$('paymentBreakdown').innerHTML=pm.length?`<div class="payment-list">${pm.map((x,i)=>`<div class="payment-row"><span class="legend-swatch" style="background:${PALETTE[i%PALETTE.length]}"></span>${esc(x.name)} <strong>${currency(x.value)}</strong></div>`).join('')}</div>`:emptyMarkup('No payment data for this period.');
}
function renderSettings(){const budgetCats=categories('expense');$('budgetsEditor').innerHTML=budgetCats.map(c=>`<label class="budget-edit-row"><span>${esc(c)}</span><input type="number" inputmode="decimal" min="0" max="999999999" step="1" data-budget="${esc(c)}" placeholder="No limit" value="${state.prefs.budgets[c]||''}"></label>`).join('');const tags=[...state.prefs.expenseExtras.map(c=>({c,type:'expense'})),...state.prefs.incomeExtras.map(c=>({c,type:'income'}))];$('customCategoryList').innerHTML=tags.length?tags.map(x=>`<span class="tag">${esc(x.c)} <small>${x.type==='income'?'Receipt':'Expense'}</small> <button type="button" aria-label="Remove category" data-remove-cat="${esc(x.c)}" data-cat-type="${x.type}">×</button></span>`).join(''):'<span class="helper">No additional categories yet.</span>';}

async function saveEntryValues(input,file,remove){
 const id=input.id||uuid(),old=state.entries.find(x=>x.id===id),now=new Date().toISOString();
 const item={id,kind:input.kind,entry_date:input.date,amount_paise:input.amount,category:input.category,merchant:input.merchant.trim(),payment_mode:input.payment,note:input.note.trim(),receipt_path:null,has_local_receipt:old?.has_local_receipt||false,deleted:false,created_at:old?.created_at||now,updated_at:now};
 if(file){const blob=await compressFile(file);await putMedia(id,blob,file.name);item.has_local_receipt=true;}
 else if(remove){await deleteMedia(id);item.has_local_receipt=false;}
 await putEntry(item);render();
 const limit=Number(state.prefs.budgets[item.category]||0),spent=sum(expensesInMonth(localMonth()).filter(x=>x.category===item.category));
 state.lastBudgetAlert=item.kind==='expense'&&limit>0&&spent>=limit*100?`Budget alert: ${item.category} spent ${currency(spent)} of ${currency(limit*100)} this month.`:null;
 return item;
}
async function compressFile(file){if(file.size>8*1024*1024)throw Error('The attachment exceeds 8 MB. Please use a smaller photo or PDF.');if(!file.type.startsWith('image/')){if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))throw Error('Attach an image or PDF only.');return file;}
try{const bm=await createImageBitmap(file),scale=Math.min(1,1400/Math.max(bm.width,bm.height)),cnv=document.createElement('canvas');cnv.width=Math.max(1,Math.round(bm.width*scale));cnv.height=Math.max(1,Math.round(bm.height*scale));const ctx=cnv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cnv.width,cnv.height);ctx.drawImage(bm,0,0,cnv.width,cnv.height);bm.close?.();const blob=await new Promise(resolve=>cnv.toBlob(resolve,'image/jpeg',.78));return blob||file;}catch{return file;}}
function pickDateFromInput(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('Choose a valid date.');return v;}
function openDialog(id=null){state.editingId=id;state.selectedFile=null;state.removeFile=false;const old=id?state.entries.find(x=>x.id===id):null;$('dialogTitle').textContent=old?'Edit entry':'Add an entry';document.querySelector(`input[name="entryType"][value="${old?.kind||'expense'}"]`).checked=true;$('entryAmount').value=old?plainRupees(old.amount_paise):'';$('entryDate').value=old?.entry_date||localDay();fillCategoryOptions('entryCategory',old?.kind||'expense',old?.category);$('entryMerchant').value=old?.merchant||'';$('entryPayment').value=old?.payment_mode||'UPI';$('entryNote').value=old?.note||'';$('entryFile').value='';$('filePreview').hidden=true;$('removeAttachment').hidden=!(old&&(old.has_local_receipt||old.receipt_path));$('fileText').textContent=old&&(old.has_local_receipt||old.receipt_path)?'Replace attached bill / receipt':'Tap to attach a photo or PDF';$('entryDialog').showModal();}
function closeDialog(){if(state.pendingObjURL){URL.revokeObjectURL(state.pendingObjURL);state.pendingObjURL=null;}$('entryDialog').close();}
async function showFilePreview(){const preview=$('filePreview');if(state.pendingObjURL)URL.revokeObjectURL(state.pendingObjURL);const f=state.selectedFile;if(!f){preview.hidden=true;return;}const url=URL.createObjectURL(f);state.pendingObjURL=url;preview.innerHTML=f.type.startsWith('image/')?`<img src="${url}" alt="Attached receipt preview"><span>${esc(f.name)}</span>`:`<strong>📄 ${esc(f.name)}</strong>`;preview.hidden=false;}
async function viewReceipt(id){
 try{const media=await getMedia(id);if(!media?.blob)throw Error('Bill photo missing on this device. Restore a full JSON backup if available.');
 const url=URL.createObjectURL(media.blob);const windowRef=window.open(url,'_blank','noopener,noreferrer');if(!windowRef){download(media.name||'receipt',media.blob,media.mime||'application/octet-stream');}
 setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){toast(e.message,true);}
}
async function handleActions(e){const b=e.target.closest('[data-action]');if(!b)return;const id=b.dataset.id;if(b.dataset.action==='edit')openDialog(id);else if(b.dataset.action==='receipt')viewReceipt(id);else if(b.dataset.action==='delete'){state.deleteId=id;$('confirmDialog').showModal();}}
async function deleteTransaction(){const id=state.deleteId;if(!id)return;const old=state.entries.find(x=>x.id===id);if(!old)return;
 await putEntry({...old,deleted:true,updated_at:new Date().toISOString()});await deleteMedia(id);state.deleteId=null;$('confirmDialog').close();render();toast('Entry deleted.');}
function download(filename,data,type){const blob=data instanceof Blob?data:new Blob([data],{type});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function blobToDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});}
function dataURLToBlob(data){const [meta,b64]=data.split(','),mime=meta.match(/data:(.*?);/)?.[1]||'application/octet-stream',raw=atob(b64),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Blob([bytes],{type:mime});}
async function exportJSON(){try{const list=active(),arr=[];for(const item of list){const media=await getMedia(item.id);arr.push({...item,attachment:media?.blob?await blobToDataURL(media.blob):null,attachment_name:media?.name||null});}download(`home-ledger-backup-${localDay()}.json`,JSON.stringify({app:'Home Ledger',version:1,exported_at:new Date().toISOString(),entries:arr,prefs:state.prefs},null,2),'application/json');toast(`Backup saved with ${arr.length} entries.`);}catch(e){toast('Could not create backup: '+e.message,true);}}
function csvVal(x){return '"'+String(x??'').replaceAll('"','""')+'"';}
function exportCSV(){const header=['Date','Type','Category','Amount INR','Shop or Person','Payment Mode','Notes','Has Receipt'];const rows=active().sort((a,b)=>a.entry_date.localeCompare(b.entry_date)).map(x=>[x.entry_date,x.kind==='expense'?'Expenditure':'Receipt',x.category,plainRupees(x.amount_paise),x.merchant,x.payment_mode,x.note,x.has_local_receipt||x.receipt_path?'Yes':'No']);const content='\ufeff'+[header,...rows].map(row=>row.map(csvVal).join(',')).join('\r\n');download(`home-ledger-transactions-${localDay()}.csv`,content,'text/csv;charset=utf-8');toast('CSV exported.');}
async function importJSON(file){try{
 if(file.size>100*1024*1024)throw Error('Backup exceeds 100 MB. Restore a smaller backup.');
 const data=JSON.parse(await file.text());if(data?.app!=='Home Ledger'||!Array.isArray(data.entries))throw Error('Not a valid Home Ledger backup.');
 if(data.entries.length>10000)throw Error('Too many entries in backup.');
 let count=0;
 for(const raw of data.entries){if(!raw.id||!['income','expense'].includes(raw.kind)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(raw.entry_date)||!Number.isSafeInteger(raw.amount_paise)||raw.amount_paise<1)continue;
 const old=state.entries.find(x=>x.id===raw.id);if(old&&!old.deleted&&old.updated_at>=(raw.updated_at||''))continue;
 const entry={id:raw.id,kind:raw.kind,entry_date:raw.entry_date,amount_paise:raw.amount_paise,category:String(raw.category||'Other').slice(0,80),merchant:String(raw.merchant||'').slice(0,100),payment_mode:String(raw.payment_mode||'UPI').slice(0,40),note:String(raw.note||'').slice(0,500),receipt_path:null,has_local_receipt:false,deleted:false,created_at:raw.created_at||new Date().toISOString(),updated_at:new Date().toISOString()};
 if(raw.attachment&&/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,/.test(raw.attachment)){const blob=dataURLToBlob(raw.attachment);if(blob.size<=8*1024*1024){await putMedia(entry.id,blob,raw.attachment_name||'Receipt');entry.has_local_receipt=true;}}
 await putEntry(entry);count++;}
 if(data.prefs&&typeof data.prefs==='object'){state.prefs={...state.prefs,...data.prefs,budgets:{...state.prefs.budgets,...(data.prefs.budgets||{})}};storePrefs();}
 render();toast(`${count} entries restored from backup.`);
 }catch(e){toast('Restore failed: '+e.message,true);}finally{$('importJSON').value='';}
}
function openQuick(){openDialog();}
async function quickSubmit(e){e.preventDefault();try{const kind=document.querySelector('input[name="quickType"]:checked').value;await saveEntryValues({kind,date:localDay(),amount:amountToPaise($('quickAmount').value),category:$('quickCategory').value,merchant:'',payment:'UPI',note:$('quickNote').value},null,false);$('quickAmount').value='';$('quickNote').value='';toast(state.lastBudgetAlert||'Entry saved.');}catch(err){toast(err.message,true);}}
async function detailedSubmit(e){e.preventDefault();const btn=$('saveEntry');try{buttonBusy(btn,true,'Saving...');const kind=document.querySelector('input[name="entryType"]:checked').value;await saveEntryValues({id:state.editingId,kind,date:pickDateFromInput($('entryDate').value),amount:amountToPaise($('entryAmount').value),category:$('entryCategory').value,merchant:$('entryMerchant').value,payment:$('entryPayment').value,note:$('entryNote').value},state.selectedFile,state.removeFile);closeDialog();toast(state.lastBudgetAlert||(state.editingId?'Entry updated.':'Entry saved.'));}catch(err){toast(err.message,true);}finally{buttonBusy(btn,false,'Save entry');}}
function saveBudgets(){for(const input of document.querySelectorAll('[data-budget]')){const v=input.value.trim();if(v===''){delete state.prefs.budgets[input.dataset.budget];continue;}if(!/^\d+(?:\.\d{1,2})?$/.test(v)||Number(v)>999999999){toast('Check budget values (positive rupees only).',true);return;}state.prefs.budgets[input.dataset.budget]=Number(v);}storePrefs();render();toast('Budgets saved.');}
function addCategory(e){e.preventDefault();const type=$('newCategoryType').value,name=$('newCategoryName').value.trim().replace(/\s+/g,' ');if(name.length<2){toast('Category name must be at least 2 characters.',true);return;}if(categories(type).some(x=>x.toLowerCase()===name.toLowerCase())){toast('This category already exists.',true);return;}const key=type==='expense'?'expenseExtras':'incomeExtras';state.prefs[key].push(name);storePrefs();$('newCategoryName').value='';render();fillCategoryOptions('quickCategory',document.querySelector('input[name="quickType"]:checked').value);toast('Category added.');}
function removeCategory(e){const b=e.target.closest('[data-remove-cat]');if(!b)return;const key=b.dataset.catType==='income'?'incomeExtras':'expenseExtras';state.prefs[key]=state.prefs[key].filter(x=>x!==b.dataset.removeCat);storePrefs();render();toast('Category removed from dropdown. Existing entries are unchanged.');}

function bindEvents(){
 document.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.nav)));
 $('topAdd').onclick=$('transactionsAdd').onclick=$('mobileAdd').onclick=$('openDetailed').onclick=openQuick;
 document.querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>setPeriod(b.dataset.period)));
 document.querySelectorAll('[data-shift]').forEach(b=>b.addEventListener('click',()=>shiftPeriod(Number(b.dataset.shift))));
 ['periodAnchor','insightAnchor'].forEach(id=>$(id)?.addEventListener('change',e=>{state.anchor=e.target.value||localDay();render();}));
 ['txSearch','txMonth','txType','txCategory'].forEach(id=>$(id).addEventListener(id==='txSearch'?'input':'change',renderTransactions));
 $('clearFilters').onclick=()=>{$('txSearch').value='';$('txMonth').value='';$('txType').value='all';$('txCategory').value='all';renderTransactions();};
 updateTypeRadio('quickType','quickCategory');updateTypeRadio('entryType','entryCategory');
 $('quickForm').addEventListener('submit',quickSubmit);$('entryForm').addEventListener('submit',detailedSubmit);
 $('closeDialog').onclick=$('cancelDialog').onclick=closeDialog;
 $('entryDialog').addEventListener('click',e=>{if(e.target===$('entryDialog'))closeDialog();});
 $('entryFile').addEventListener('change',async e=>{state.selectedFile=e.target.files[0]||null;state.removeFile=false;$('removeAttachment').hidden=!state.selectedFile;await showFilePreview();});
 $('removeAttachment').onclick=()=>{state.removeFile=true;state.selectedFile=null;$('entryFile').value='';$('filePreview').hidden=true;$('removeAttachment').hidden=true;$('fileText').textContent='Tap to attach a photo or PDF';};
 document.addEventListener('click',e=>{handleActions(e);removeCategory(e);});
 $('cancelDelete').onclick=()=>{state.deleteId=null;$('confirmDialog').close();};
 $('confirmDelete').onclick=deleteTransaction;
 $('saveBudgets').onclick=saveBudgets;
 $('categoryAddForm').addEventListener('submit',addCategory);
 $('exportJSON').onclick=exportJSON;$('exportCSV').onclick=exportCSV;
 $('importJSON').addEventListener('change',e=>{if(e.target.files[0])importJSON(e.target.files[0]);});
}
async function init(){try{
 state.db=await openDB();state.entries=await readAll('entries');
 $('headerDate').textContent=new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short'}).format(new Date());
 $('txMonth').value='';fillCategoryOptions('quickCategory','expense');
 bindEvents();render();
 try{if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});}catch{}
 }catch(err){document.body.innerHTML=`<main style="max-width:500px;margin:10vh auto;padding:20px;font-family:system-ui"><h1>Unable to start Home Ledger</h1><p>The browser could not open local storage. Open the app using Chrome on an HTTPS website.</p><pre>${esc(err.message)}</pre></main>`;}
}
init();
})();
