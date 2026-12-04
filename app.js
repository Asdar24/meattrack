import{auth,db,storage,firebaseConfig}from'./firebase-config.js';
import{initializeApp,deleteApp}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import{ref as sref,uploadBytes,getDownloadURL}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';
import{getAuth,createUserWithEmailAndPassword,sendPasswordResetEmail,signInWithEmailAndPassword,onAuthStateChanged,signOut}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import{collection,doc,getDoc,getDocs,setDoc,query,orderBy,limit,where,runTransaction,serverTimestamp,increment,getCountFromServer,deleteDoc}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
const STORE={name:'Toko Daging Segar',addr:'Jl. Contoh No. 1, Mataram',tel:'08xx-xxxx-xxxx'};
const $=s=>document.querySelector(s),rp=n=>'Rp'+Math.round(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kg=g=>(g/1000).toLocaleString('id-ID',{maximumFractionDigits:3})+' kg';
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
const err=e=>alert(e.message||e);
const toast=(m,k)=>{const t=document.createElement('div');t.className='toast '+(k||'');t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),4200)};
window.alert=m=>toast(String(m),/gagal|salah|tidak|kurang|harus|wajib|melebihi|maks|masih|format/i.test(m)?'bad':'ok');
let me,P=[],cart=[],S={},pend=null,view='pos';
const isOwner=()=>me.role==='owner';
$('#out').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{
 if(!u){location.replace('login.html');return}
  let s;try{s=await getDoc(doc(db,'users',u.uid))}catch(e){await signOut(auth);location.replace('login.html?e=baca');return}
 if(!s.exists()||!s.data().active){await signOut(auth);location.replace('login.html?e=akun');return}
 me={uid:u.uid,...s.data()};$('#boot').hidden=true;$('#app').hidden=false;
 $('#av').textContent=(me.name||'?').trim().charAt(0).toUpperCase();$('#who').textContent=`${me.name} (${me.role==='owner'?'Pemilik':'Kasir'})`;document.querySelectorAll('[data-own]').forEach(n=>n.hidden=!isOwner());
 try{const s=await getDoc(doc(db,'settings','store'));if(s.exists())Object.assign(STORE,s.data())}catch{}
 go('dash')});
$('#nav').onclick=e=>{const l=e.target.closest('a');l&&l.dataset.v&&go(l.dataset.v)};
async function loadP(){const s=await getDocs(query(collection(db,'products'),orderBy('name')));P=s.docs.map(d=>({id:d.id,...d.data()}))}
async function go(v,a){view=v;$('#view').onclick=null;$('#view').innerHTML='<div class="load"><i></i></div>';document.querySelectorAll('nav a').forEach(n=>n.classList.toggle('on',n.dataset.v===(v==='cdetail'?'customers':v)));
 try{await({dash:vDash,pos:vPos,products:vProducts,sales:vSales,debts:vDebts,reports:vReports,customers:vCust,cdetail:vCDet,users:vUsers,settings:vSettings,stockhist:vStockH}[v])(a)}catch(e){err(e)}}
/* ---------- PRODUK & STOK ---------- */
async function vProducts(){await loadP();const el=$('#view');
 const draw=q=>{el.querySelector('tbody').innerHTML=P.filter(p=>norm(p.name).includes(norm(q))).map(p=>`<tr><td><img class="th" ${p.photoUrl?`src="${esc(p.photoUrl)}"`:''} alt=""></td><td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${rp(p.pricePerKg)}</td>${isOwner()?`<td>${rp(p.costPerKg)}</td>`:''}
  <td>${kg(p.stockGram)} ${p.stockGram<=p.minStockGram?'<span class="tag r">menipis</span>':''}</td><td><span class="tag ${p.active?'':'r'}">${p.active?'aktif':'nonaktif'}</span></td>
  <td>${isOwner()?`<button class="btn s" data-e="${p.id}">Ubah</button> <button class="btn s g" data-s="${p.id}">Stok</button>`:''}</td></tr>`).join('')||'<tr><td colspan=7>Belum ada produk.</td></tr>'};
 el.innerHTML=`<div class="bar"><h2>Produk &amp; stok</h2><div><button class="btn" id="sh">Riwayat stok</button> ${isOwner()?'<button class="btn g" id="np">Tambah produk</button> <button class="btn" id="seed">Isi contoh data</button>':''}</div></div>
 <div class="bar"><input id="q" placeholder="Cari produk"></div><table class="tbl"><thead><tr><th></th><th>Nama</th><th>Kategori</th><th>Harga/kg</th>${isOwner()?'<th>Modal/kg</th>':''}<th>Stok</th><th>Status</th><th></th></tr></thead><tbody></tbody></table>`;
 draw('');$('#q').oninput=e=>draw(e.target.value);
 el.onclick=e=>{const b=e.target;if(b.dataset.e)pForm(P.find(p=>p.id===b.dataset.e));if(b.dataset.s)stockAdj(P.find(p=>p.id===b.dataset.s))};
 if(isOwner()){$('#np').onclick=()=>pForm();$('#seed').onclick=seed}$('#sh').onclick=()=>go('stockhist')}
function pForm(p={}){const d=$('#dlg');d.innerHTML=`<form id="pf"><h2>${p.id?'Ubah':'Tambah'} produk</h2>
 <input name="name" placeholder="Nama daging" value="${esc(p.name)}" required><input name="category" placeholder="Kategori" value="${esc(p.category)}" required>
 <input name="pricePerKg" type="number" min="1" placeholder="Harga jual per kg" value="${p.pricePerKg??''}" required>
 <input name="costPerKg" type="number" min="0" placeholder="Harga modal per kg" value="${p.costPerKg??''}" required>
 <input name="min" type="number" min="0" step="0.1" placeholder="Stok minimum (kg)" value="${p.minStockGram!=null?p.minStockGram/1000:''}" required>
 <label>Foto produk (maks 1 MB)<input type="file" name="photo" accept="image/*"></label><label><input type="checkbox" name="active" style="width:auto" ${p.active!==false?'checked':''}> Aktif dijual</label>
 <div><button class="btn g">Simpan</button> <button type="button" class="btn" onclick="dlg.close()">Batal</button></div></form>`;d.showModal();
 $('#pf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
  const data={name:f.get('name').trim(),normalizedName:norm(f.get('name')),category:f.get('category').trim(),pricePerKg:+f.get('pricePerKg'),costPerKg:+f.get('costPerKg'),minStockGram:Math.round(+f.get('min')*1000),active:!!f.get('active'),updatedAt:serverTimestamp()};
  if(!p.id)data.stockGram=0;
  try{const pid=p.id||doc(collection(db,'products')).id,fl=f.get('photo');
   if(fl&&fl.size){if(fl.size>1048576)throw new Error('Foto maksimal 1 MB');const r=sref(storage,'products/'+pid+'/photo');await uploadBytes(r,fl);data.photoUrl=await getDownloadURL(r)}
   await setDoc(doc(db,'products',pid),data,{merge:true});d.close();go('products')}catch(x){err(x)}}}
async function stockAdj(p){const v=prompt(`Stok ${p.name} saat ini ${kg(p.stockGram)}.\nKetik: +2.5 (tambah kg), -1 (kurangi kg), =10 (koreksi jadi 10 kg)`);if(!v)return;
 const m=v.trim().match(/^([+\-=])\s*(\d+(?:[.,]\d+)?)$/);if(!m)return alert('Format salah. Contoh: +2.5');
 const g=Math.round(parseFloat(m[2].replace(',','.'))*1000),note=prompt('Keterangan perubahan')||'';
 try{await runTransaction(db,async t=>{const r=doc(db,'products',p.id),s=await t.get(r),cur=s.data().stockGram;
  const nw=m[1]==='+'?cur+g:m[1]==='-'?cur-g:g;if(nw<0)throw new Error('Stok tidak boleh negatif');
  t.update(r,{stockGram:nw,updatedAt:serverTimestamp()});
  t.set(doc(collection(db,'stock_movements')),{productId:p.id,productName:p.name,type:{'+':'tambah','-':'kurang','=':'koreksi'}[m[1]],changeGram:nw-cur,afterGram:nw,note,userId:me.uid,userName:me.name,createdAt:serverTimestamp()})});go('products')}catch(x){err(x)}}
async function seed(){const d=[['Daging sapi','Sapi',130000,110000],['Iga sapi','Sapi',110000,90000],['Tulang sapi','Sapi',45000,32000],['Daging ayam','Ayam',38000,31000]];
 try{for(const[n,c,h,m]of d)await setDoc(doc(db,'products',norm(n).replace(/ /g,'-')),{name:n,normalizedName:norm(n),category:c,pricePerKg:h,costPerKg:m,stockGram:20000,minStockGram:3000,active:true,updatedAt:serverTimestamp()});go('products')}catch(x){err(x)}}
/* ---------- KASIR ---------- */
async function vPos(){await loadP();await loadC();selC=null;const A=P.filter(p=>p.active);pend=pend||'INV-'+new Date().toISOString().slice(2,10).replace(/-/g,'')+'-'+Math.random().toString(36).slice(2,7).toUpperCase();
 $('#view').innerHTML=`<div class="bar"><h2>Kasir</h2><span class="tag">${pend}</span></div><div class="pos"><div class="card"><h3>Pilih daging</h3>
 <input id="ps" placeholder="Cari produk" style="margin-bottom:8px"><select id="pp" size="6"></select>
 <div class="row" style="margin-top:8px"><input id="qty" type="number" min="0" step="any" placeholder="Berat"><select id="un"><option value="kg">kg</option><option value="g">gram</option></select><button class="btn g" id="add">Tambah ke keranjang</button></div></div>
 <div class="card"><h3>Keranjang</h3><table class="tbl"><tbody id="ct"></tbody></table><p class="total" id="tt"></p>
 <div class="row"><input id="cn" list="cl" placeholder="Nama pelanggan (wajib)"><datalist id="cl">${C.map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist><input id="cw" placeholder="WhatsApp (opsional)"></div>
 <div class="row"><select id="pm"><option value="tunai">Tunai</option><option value="transfer">Transfer</option><option value="utang">Utang</option></select><input id="pa" type="number" min="0" placeholder="Uang diterima"><input id="rf" placeholder="Referensi transfer"></div>
 <p id="kb"></p><button class="btn g" id="ok" style="width:100%">Proses transaksi</button></div></div>`;
 const fill=q=>$('#pp').innerHTML=A.filter(p=>norm(p.name).includes(norm(q))).map(p=>`<option value="${p.id}">${esc(p.name)} — ${rp(p.pricePerKg)}/kg (stok ${kg(p.stockGram)})</option>`).join('');
 fill('');$('#ps').oninput=e=>fill(e.target.value);
 const est=()=>cart.reduce((s,c)=>s+Math.round(c.price*c.gram/1000),0);
 const dr=()=>{$('#ct').innerHTML=cart.map((c,i)=>`<tr><td>${esc(c.name)}</td><td>${kg(c.gram)}</td><td>${rp(c.price*c.gram/1000)}</td><td><button class="btn s" data-d="${i}">Hapus</button></td></tr>`).join('')||'<tr><td>Keranjang kosong. Pilih daging lalu isi berat.</td></tr>';
  $('#tt').textContent='Total '+rp(est());const pa=+$('#pa').value||0,m=$('#pm').value;
  $('#kb').textContent=m==='tunai'?(pa>=est()&&est()?'Kembalian '+rp(pa-est()):'Uang diterima kurang dari total'):m==='utang'?'Sisa utang '+rp(Math.max(0,est()-pa)):'Transfer sebesar total'};
 $('#add').onclick=()=>{const p=A.find(x=>x.id===$('#pp').value),n=+$('#qty').value;if(!p||!(n>0))return alert('Pilih daging dan isi berat.');
  const gram=Math.round($('#un').value==='kg'?n*1000:n),ex=cart.find(c=>c.id===p.id),tot=(ex?ex.gram:0)+gram;
  if(tot>p.stockGram)return alert('Stok tidak cukup. Tersedia '+kg(p.stockGram));
  ex?ex.gram=tot:cart.push({id:p.id,name:p.name,price:p.pricePerKg,gram});$('#qty').value='';dr()};
 $('#ct').onclick=e=>{if(e.target.dataset.d){cart.splice(+e.target.dataset.d,1);dr()}};$('#pa').oninput=$('#pm').onchange=dr;dr();
 $('#cn').oninput=e=>{selC=C.find(c=>norm(c.name)===norm(e.target.value))||null;if(selC&&selC.wa)$('#cw').value=selC.wa};
 $('#ok').onclick=()=>checkout($('#cn').value.trim(),$('#cw').value.replace(/\D/g,''),$('#pm').value,+$('#pa').value||0,$('#rf').value.trim())}
async function checkout(name,wa,method,paid,ref){
 if(!cart.length)return alert('Keranjang kosong.');if(!name)return alert('Nama pelanggan wajib diisi.');
 const id=pend,cid=selC&&norm(selC.name)===norm(name)?selC.id:(norm(name)+'_'+wa).replace(/[^a-z0-9_]/g,'-');let sale;
 try{await runTransaction(db,async t=>{
  const sr=doc(db,'sales',id);if((await t.get(sr)).exists())throw new Error('Nota ini sudah tersimpan.');
  const cr=doc(db,'customers',cid),ps=await Promise.all(cart.map(c=>t.get(doc(db,'products',c.id)))),cs=await t.get(cr),items=[];
  ps.forEach((s,i)=>{const p=s.data(),c=cart[i];if(!s.exists()||!p.active)throw new Error(c.name+' tidak tersedia');if(p.stockGram<c.gram)throw new Error('Stok '+c.name+' tidak cukup');
   items.push({productId:c.id,name:p.name,gram:c.gram,pricePerKg:p.pricePerKg,costPerKg:p.costPerKg,subtotal:Math.round(p.pricePerKg*c.gram/1000),newStock:p.stockGram-c.gram})});
  const total=items.reduce((s,i)=>s+i.subtotal,0);let change=0,debt=0,pay=paid;
  if(method==='tunai'){if(paid<total)throw new Error('Uang diterima kurang dari total');change=paid-total}
  else if(method==='transfer')pay=total;else{if(paid>=total)throw new Error('Pembayaran awal harus kurang dari total untuk utang');debt=total-paid}
  const phone=wa?(wa.startsWith('0')?'62'+wa.slice(1):wa):'';
  sale={noNota:id,customerId:cid,customerName:name,customerNameNorm:norm(name),customerWa:phone,items:items.map(({newStock,...r})=>r),total,method,paidAmount:pay,change,debtRemaining:debt,transferRef:ref,
   paymentStatus:debt>0?'belum lunas':'lunas',cashierId:me.uid,cashierName:me.name,createdAt:serverTimestamp()};
  items.forEach(i=>{t.update(doc(db,'products',i.productId),{stockGram:i.newStock,updatedAt:serverTimestamp()});
   t.set(doc(collection(db,'stock_movements')),{productId:i.productId,productName:i.name,type:'penjualan',changeGram:-i.gram,afterGram:i.newStock,note:'Nota '+id,userId:me.uid,userName:me.name,createdAt:serverTimestamp()})});
  const cd={name,normalizedName:norm(name),wa:phone,lastTxAt:serverTimestamp(),totalTx:increment(1),totalPurchase:increment(total),totalDebt:increment(debt)};
  t.set(cr,cd,{merge:true});t.set(sr,sale);
  if(debt>0)t.set(doc(db,'debts',id),{saleId:id,customerId:cid,customerName:name,customerWa:phone,total,remaining:debt,createdAt:serverTimestamp()})});
  const keep={...sale,createdAt:new Date()};cart=[];pend=null;await go('pos');receipt(keep)}catch(x){err(x)}}
/* ---------- NOTA ---------- */
function rText(s){const dt=(s.createdAt?.toDate?s.createdAt.toDate():s.createdAt).toLocaleString('id-ID');
 return[STORE.name,STORE.addr,'Telp '+STORE.tel,'------------------------------','Nota: '+s.noNota,dt,'Pelanggan: '+s.customerName+(s.customerWa?' ('+s.customerWa+')':''),'Kasir: '+s.cashierName,'------------------------------',
 ...s.items.map(i=>`${i.name}\n  ${kg(i.gram)} x ${rp(i.pricePerKg)}/kg = ${rp(i.subtotal)}`),'------------------------------','TOTAL: '+rp(s.total),'Metode: '+s.method,
 s.method==='tunai'?`Diterima: ${rp(s.paidAmount)}\nKembalian: ${rp(s.change)}`:s.method==='utang'?`Dibayar awal: ${rp(s.paidAmount)}\nSisa utang: ${rp(s.debtRemaining)}`:'Dibayar: '+rp(s.paidAmount),'Status: '+s.paymentStatus,'Terima kasih!'].join('\n')}
function receipt(s){const t=rText(s),wa=s.customerWa?`https://wa.me/${s.customerWa}?text=${encodeURIComponent(t)}`:`https://wa.me/?text=${encodeURIComponent(t)}`;
 const d=$('#dlg');d.innerHTML=`<h2>Nota ${esc(s.noNota)}</h2><pre style="font:13px monospace;white-space:pre-wrap">${esc(t)}</pre><div><button class="btn" id="pr">Cetak / simpan PDF</button> <a class="btn g" style="text-decoration:none;display:inline-block" href="${wa}" target="_blank">Kirim WhatsApp</a> <button class="btn ghost" style="color:#12294d;border-color:#ccc" onclick="dlg.close()">Tutup</button></div>`;
 d.showModal();$('#pr').onclick=()=>{const w=window.open('','_blank');w.document.write(`<pre style="font:14px monospace;width:300px">${esc(t)}</pre>`);w.document.close();w.print()}}
/* ---------- RIWAYAT ---------- */
async function vSales(){$('#view').innerHTML=`<div class="bar"><h2>Transaksi</h2><input id="q" placeholder="Awalan nama pelanggan, lalu Enter"></div><table class="tbl"><thead><tr><th>Nota</th><th>Tanggal</th><th>Pelanggan</th><th>Total</th><th>Metode</th><th>Status</th><th>Kasir</th><th></th></tr></thead><tbody id="tb"></tbody></table>`;
 const load=async q=>{const c=collection(db,'sales');const n=norm(q||'');
  const s=await getDocs(n?query(c,orderBy('customerNameNorm'),where('customerNameNorm','>=',n),where('customerNameNorm','<=',n+'\uf8ff'),limit(50)):query(c,orderBy('createdAt','desc'),limit(50)));
  S={};$('#tb').innerHTML=s.docs.map(d=>{const x=d.data();S[d.id]=x;return`<tr><td>${esc(x.noNota)}</td><td>${x.createdAt?.toDate().toLocaleString('id-ID')||''}</td><td>${esc(x.customerName)}</td><td>${rp(x.total)}</td><td>${x.method}</td><td><span class="tag ${x.debtRemaining>0?'r':''}">${x.paymentStatus}</span></td><td>${esc(x.cashierName)}</td><td><button class="btn s" data-n="${d.id}">Nota</button></td></tr>`}).join('')||'<tr><td colspan=8>Tidak ada transaksi.</td></tr>'};
 $('#q').onkeydown=e=>e.key==='Enter'&&load(e.target.value).catch(err);$('#tb').onclick=e=>e.target.dataset.n&&receipt(S[e.target.dataset.n]);await load('')}
/* ---------- UTANG ---------- */
async function vDebts(){const s=await getDocs(query(collection(db,'debts'),where('remaining','>',0)));const D=s.docs.map(d=>({id:d.id,...d.data()}));
 $('#view').innerHTML=`<div class="bar"><h2>Utang pelanggan</h2><b>Total ${rp(D.reduce((a,d)=>a+d.remaining,0))}</b></div><table class="tbl"><thead><tr><th>Nota</th><th>Pelanggan</th><th>WhatsApp</th><th>Total</th><th>Sisa</th><th></th></tr></thead><tbody>${D.map(d=>`<tr><td>${esc(d.saleId)}</td><td>${esc(d.customerName)}</td><td>${esc(d.customerWa)}</td><td>${rp(d.total)}</td><td>${rp(d.remaining)}</td><td><button class="btn s g" data-p="${d.id}">Bayar cicilan</button></td></tr>`).join('')||'<tr><td colspan=6>Tidak ada utang berjalan.</td></tr>'}</tbody></table>`;
 $('#view').onclick=async e=>{const id=e.target.dataset.p;if(!id)return;const d=D.find(x=>x.id===id),v=+prompt('Jumlah pembayaran (maks '+d.remaining+')');if(!(v>0))return;
  try{await runTransaction(db,async t=>{const dr=doc(db,'debts',id),ds=await t.get(dr),rem=ds.data().remaining;if(v>rem)throw new Error('Melebihi sisa utang');
   t.update(dr,{remaining:rem-v,updatedAt:serverTimestamp()});t.update(doc(db,'sales',id),{debtRemaining:rem-v,paymentStatus:rem-v>0?'belum lunas':'lunas'});
   t.set(doc(db,'customers',d.customerId),{totalDebt:increment(-v)},{merge:true});
   t.set(doc(collection(db,'debt_payments')),{debtId:id,saleId:id,customerId:d.customerId,customerName:d.customerName,amount:v,userId:me.uid,userName:me.name,createdAt:serverTimestamp()})});
   alert('Pembayaran tercatat. Sisa '+rp(d.remaining-v));go('debts')}catch(x){err(x)}}}

/* ---------- UTIL LAPORAN ---------- */
const dk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const gk=(m,d)=>m==='month'?dk(d).slice(0,7):m==='week'?dk(new Date(d.getFullYear(),d.getMonth(),d.getDate()-((d.getDay()+6)%7))):dk(d);
const cost=s=>s.items.reduce((a,i)=>a+Math.round(i.costPerKg*i.gram/1000),0),profit=s=>s.total-cost(s);
const sum=(a,f)=>a.reduce((x,s)=>x+f(s),0);
const grp=(arr,kf)=>{const m=new Map();arr.forEach(s=>{const k=kf(s);if(!m.has(k))m.set(k,[]);m.get(k).push(s)});return[...m]};
async function fetchSales(from,to){const s=await getDocs(query(collection(db,'sales'),where('createdAt','>=',from),where('createdAt','<',to),orderBy('createdAt','desc'),limit(5000)));return s.docs.map(d=>d.data())}
/* ---------- DASHBOARD ---------- */
let ch;
async function vDash(mode='day'){await loadP();
 const now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate()),tm=new Date(t0.getTime()+864e5),own=isOwner();
 const from=mode==='day'?new Date(t0-13*864e5):mode==='week'?new Date(t0-((t0.getDay()+6)%7)*864e5-7*7*864e5):new Date(now.getFullYear(),now.getMonth()-5,1);
 const[all,rec,dbt,cn]=await Promise.all([fetchSales(from,tm),getDocs(query(collection(db,'sales'),orderBy('createdAt','desc'),limit(5))),getDocs(query(collection(db,'debts'),where('remaining','>',0))),getCountFromServer(collection(db,'customers'))]);
 const tdy=all.filter(s=>s.createdAt.toDate()>=t0),card=(l,v)=>`<div class="card st"><small>${l}</small><b>${v}</b></div>`;
 const low=P.filter(p=>p.active&&p.stockGram<=p.minStockGram),act=P.filter(p=>p.active);
 $('#view').innerHTML=`<div class="bar"><h2>Dashboard</h2></div><div class="stats">
 ${card('Penjualan hari ini',rp(sum(tdy,s=>s.total)))}${card('Transaksi hari ini',tdy.length)}${own?card('Keuntungan hari ini',rp(sum(tdy,profit))):''}
 ${card('Jenis daging',act.length)}${card('Total stok',kg(sum(act,p=>p.stockGram)))}${card('Pelanggan',cn.data().count)}${own?card('Total utang pelanggan',rp(dbt.docs.reduce((a,d)=>a+d.data().remaining,0))):''}</div>
 <div class="card"><div class="bar"><h3 style="margin:0">Grafik penjualan</h3><select id="gm" style="max-width:200px"><option value="day">Harian (14 hari)</option><option value="week">Mingguan (8 minggu)</option><option value="month">Bulanan (6 bulan)</option></select></div><div style="height:280px"><canvas id="cv"></canvas></div></div>
 <div class="pos"><div class="card"><h3>Transaksi terbaru</h3><table class="tbl"><tbody>${rec.docs.map(d=>{const x=d.data();return`<tr><td>${esc(x.noNota)}</td><td>${esc(x.customerName)}</td><td>${rp(x.total)}</td><td><span class="tag ${x.debtRemaining>0?'r':''}">${x.paymentStatus}</span></td></tr>`}).join('')||'<tr><td>Belum ada transaksi.</td></tr>'}</tbody></table></div>
 <div class="card"><h3>Stok menipis</h3><table class="tbl"><tbody>${low.map(p=>`<tr><td>${esc(p.name)}</td><td>${kg(p.stockGram)}</td><td><span class="tag r">min ${kg(p.minStockGram)}</span></td></tr>`).join('')||'<tr><td>Semua stok aman.</td></tr>'}</tbody></table></div></div>`;
 $('#gm').value=mode;$('#gm').onchange=e=>vDash(e.target.value).catch(err);
 const g=grp(all,s=>gk(mode,s.createdAt.toDate())).sort((x,y)=>x[0]<y[0]?-1:1);if(ch)ch.destroy();
 const ds=[{label:'Penjualan',data:g.map(x=>sum(x[1],s=>s.total)),backgroundColor:'#12294d'}];
 if(own)ds.push({label:'Keuntungan',data:g.map(x=>sum(x[1],profit)),backgroundColor:'#1f9d62'});
 ch=new Chart($('#cv'),{type:'bar',data:{labels:g.map(x=>x[0]),datasets:ds},options:{maintainAspectRatio:false,scales:{y:{ticks:{callback:v=>rp(v)}}}}})}
/* ---------- LAPORAN ---------- */
async function vReports(){if(!isOwner())return $('#view').innerHTML='<p>Laporan hanya untuk pemilik.</p>';
 const t=new Date();let cur=null;
 $('#view').innerHTML=`<div class="bar"><h2>Laporan</h2></div><div class="card"><div class="row"><select id="rt"><option value="day">Penjualan harian</option><option value="week">Penjualan mingguan</option><option value="month">Penjualan bulanan</option><option value="prod">Penjualan per produk</option><option value="cust">Penjualan per pelanggan</option><option value="profit">Keuntungan per nota</option><option value="pay">Metode pembayaran</option><option value="debt">Utang pelanggan</option><option value="stock">Stok produk</option></select>
 <input id="rf1" type="date" value="${dk(new Date(t.getFullYear(),t.getMonth(),1))}"><input id="rf2" type="date" value="${dk(t)}"><button class="btn g" id="rs">Tampilkan</button><button class="btn" id="rc">Ekspor CSV</button><button class="btn" id="rp">Cetak / PDF</button></div></div><div class="card" id="ro"></div>`;
 const run=async()=>{const k=$('#rt').value,f=new Date($('#rf1').value+'T00:00:00'),to=new Date(new Date($('#rf2').value+'T00:00:00').getTime()+864e5);
  if(!(f<to))return alert('Rentang tanggal tidak valid.');let head,rows,note='',title=$('#rt').selectedOptions[0].text;
  if(k==='stock'){head=[['Produk'],['Kategori'],['Stok','k'],['Minimum','k'],['Status']];rows=P.map(p=>[p.name,p.category,p.stockGram,p.minStockGram,p.stockGram<=p.minStockGram?'Menipis':'Aman'])}
  else if(k==='debt'){const s=await getDocs(query(collection(db,'debts'),where('remaining','>',0)));head=[['Pelanggan'],['Nota'],['WhatsApp'],['Total','m'],['Sisa utang','m']];rows=s.docs.map(d=>d.data()).map(d=>[d.customerName,d.saleId,d.customerWa,d.total,d.remaining])}
  else{const S2=await fetchSales(f,to);note=`${S2.length} transaksi · Penjualan ${rp(sum(S2,s=>s.total))} · Keuntungan ${rp(sum(S2,profit))}`;
   if(['day','week','month'].includes(k)){head=[['Periode'],['Transaksi'],['Penjualan','m'],['Laba','m']];rows=grp(S2,s=>gk(k,s.createdAt.toDate())).sort((a,b)=>a[0]<b[0]?-1:1).map(([p,a])=>[p,a.length,sum(a,s=>s.total),sum(a,profit)])}
   else if(k==='prod'){const m={};S2.forEach(s=>s.items.forEach(i=>{const r=m[i.name]||(m[i.name]=[i.name,0,0,0]);r[1]+=i.gram;r[2]+=i.subtotal;r[3]+=i.subtotal-Math.round(i.costPerKg*i.gram/1000)}));head=[['Produk'],['Terjual','k'],['Penjualan','m'],['Laba','m']];rows=Object.values(m).sort((a,b)=>b[2]-a[2])}
   else if(k==='cust'){head=[['Pelanggan'],['Transaksi'],['Pembelian','m'],['Sisa utang','m']];rows=grp(S2,s=>s.customerName).map(([n,a])=>[n,a.length,sum(a,s=>s.total),sum(a,s=>s.debtRemaining)]).sort((a,b)=>b[2]-a[2])}
   else if(k==='pay'){head=[['Metode'],['Transaksi'],['Penjualan','m'],['Sisa utang','m']];rows=grp(S2,s=>s.method).map(([n,a])=>[n,a.length,sum(a,s=>s.total),sum(a,s=>s.debtRemaining)])}
   else{head=[['Nota'],['Tanggal'],['Pelanggan'],['Penjualan','m'],['Modal','m'],['Laba','m']];rows=S2.map(s=>[s.noNota,s.createdAt.toDate().toLocaleString('id-ID'),s.customerName,s.total,cost(s),profit(s)])}}
  cur={head,rows,title,note};
  const fmt=(v,t)=>t==='m'?rp(v):t==='k'?kg(v):esc(v);
  $('#ro').innerHTML=`<h3>${title}</h3><p>${note}</p><table class="tbl"><thead><tr>${head.map(h=>`<th>${h[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td>${fmt(v,head[i][1])}</td>`).join('')}</tr>`).join('')||`<tr><td colspan=${head.length}>Tidak ada data pada rentang ini.</td></tr>`}</tbody></table>`};
 $('#rs').onclick=()=>run().catch(err);
 $('#rc').onclick=()=>{if(!cur)return alert('Tampilkan laporan terlebih dahulu.');const q=v=>'"'+String(v).replace(/"/g,'""')+'"';
  const csv=[cur.head.map(h=>q(h[0])),...cur.rows.map(r=>r.map((v,i)=>q(cur.head[i][1]==='k'?v/1000:v)))].map(r=>r.join(',')).join('\r\n');
  const l=document.createElement('a');l.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));l.download='laporan-'+$('#rt').value+'-'+dk(new Date())+'.csv';l.click()};
 $('#rp').onclick=()=>{if(!cur)return alert('Tampilkan laporan terlebih dahulu.');const w=window.open('','_blank');
  w.document.write(`<title>${cur.title}</title><body style="font:13px sans-serif"><h2>${STORE.name}</h2>${$('#ro').innerHTML}<style>table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:5px;text-align:left}</style>`);w.document.close();w.print()};
 await run()}
/* ---------- PELANGGAN ---------- */
let C=[],selC=null;const ts=t=>t?.toDate?t.toDate().toLocaleString('id-ID'):'-';
const wa62=v=>{v=String(v||'').replace(/\D/g,'');return v.startsWith('0')?'62'+v.slice(1):v};
async function loadC(){const s=await getDocs(query(collection(db,'customers'),orderBy('normalizedName'),limit(300)));C=s.docs.map(d=>({id:d.id,...d.data()}))}
async function vCust(){$('#view').innerHTML=`<div class="bar"><h2>Pelanggan</h2><div><input id="q" placeholder="Awalan nama / nomor WA, lalu Enter" style="width:270px"> <button class="btn g" id="nc">Tambah pelanggan</button></div></div><table class="tbl"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Transaksi</th><th>Pembelian</th><th>Utang</th><th>Terakhir</th><th></th></tr></thead><tbody id="tb"></tbody></table>`;
 let L=[];const draw=()=>$('#tb').innerHTML=L.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.wa)}</td><td>${c.totalTx||0}</td><td>${rp(c.totalPurchase||0)}</td><td>${c.totalDebt>0?`<span class="tag r">${rp(c.totalDebt)}</span>`:'-'}</td><td>${ts(c.lastTxAt)}</td>
  <td><button class="btn s" data-d="${c.id}">Detail</button> <button class="btn s" data-e="${c.id}">Ubah</button>${isOwner()?` <button class="btn s" style="background:#b42323" data-x="${c.id}">Hapus</button>`:''}</td></tr>`).join('')||'<tr><td colspan=7>Pelanggan tidak ditemukan.</td></tr>';
 const load=async q=>{const c=collection(db,'customers'),n=norm(q||'');
  const s=await getDocs(!n?query(c,orderBy('normalizedName'),limit(50)):/^[\d+ ]+$/.test(n)?query(c,where('wa','==',wa62(n)),limit(50)):query(c,orderBy('normalizedName'),where('normalizedName','>=',n),where('normalizedName','<=',n+'\uf8ff'),limit(50)));
  L=s.docs.map(d=>({id:d.id,...d.data()}));draw()};
 $('#q').onkeydown=e=>e.key==='Enter'&&load(e.target.value).catch(err);$('#nc').onclick=()=>cForm();
 $('#tb').onclick=async e=>{const b=e.target,f=k=>L.find(c=>c.id===b.dataset[k]);
  if(b.dataset.d)go('cdetail',b.dataset.d);if(b.dataset.e)cForm(f('e'));
  if(b.dataset.x){const c=f('x');if(c.totalDebt>0)return alert('Pelanggan masih punya utang '+rp(c.totalDebt)+'. Lunasi dulu.');
   if(confirm('Hapus pelanggan '+c.name+'? Nota lama tetap tersimpan.'))try{await deleteDoc(doc(db,'customers',c.id));go('customers')}catch(x){err(x)}}};
 await load('')}
function cForm(c){const d=$('#dlg');d.innerHTML=`<form id="cf"><h2>${c?'Ubah':'Tambah'} pelanggan</h2><input name="name" placeholder="Nama pelanggan" value="${esc(c?.name)}" required><input name="wa" placeholder="Nomor WhatsApp (opsional)" value="${esc(c?.wa)}"><input name="addr" placeholder="Alamat" value="${esc(c?.address)}"><div><button class="btn g">Simpan</button> <button type="button" class="btn" onclick="dlg.close()">Batal</button></div></form>`;d.showModal();
 $('#cf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),name=f.get('name').trim(),wa=wa62(f.get('wa'));
  const data={name,normalizedName:norm(name),wa,address:f.get('addr').trim()},id=c?.id||(norm(name)+'_'+wa).replace(/[^a-z0-9_]/g,'-'),r=doc(db,'customers',id);
  try{if(!c&&!(await getDoc(r)).exists())Object.assign(data,{totalTx:0,totalPurchase:0,totalDebt:0});await setDoc(r,data,{merge:true});d.close();go('customers')}catch(x){err(x)}}}
async function vCDet(id){const cs=await getDoc(doc(db,'customers',id));if(!cs.exists())return go('customers');const c=cs.data();
 const[ss,ps]=await Promise.all([getDocs(query(collection(db,'sales'),where('customerId','==',id),orderBy('createdAt','desc'),limit(50))),getDocs(query(collection(db,'debt_payments'),where('customerId','==',id),orderBy('createdAt','desc'),limit(50)))]);
 S={};const pays=ps.docs.map(d=>d.data()),st=(l,v)=>`<div class="card st"><small>${l}</small><b>${v}</b></div>`;
 $('#view').innerHTML=`<div class="bar"><h2>${esc(c.name)}</h2><button class="btn" id="bk">Kembali</button></div><p class="mut">WhatsApp: ${esc(c.wa)||'-'} · Alamat: ${esc(c.address)||'-'}</p>
 <div class="stats">${st('Total transaksi',c.totalTx||0)}${st('Total pembelian',rp(c.totalPurchase||0))}${st('Total utang',rp(c.totalDebt||0))}${st('Transaksi terakhir',ts(c.lastTxAt))}</div>
 <div class="card"><h3>Riwayat pembelian</h3><table class="tbl"><tbody>${ss.docs.map(d=>{const x=d.data();S[d.id]=x;return`<tr><td>${esc(x.noNota)}</td><td>${ts(x.createdAt)}</td><td>${rp(x.total)}</td><td>${x.method}</td><td><span class="tag ${x.debtRemaining>0?'r':''}">${x.paymentStatus}</span></td><td><button class="btn s" data-n="${d.id}">Nota</button></td></tr>`}).join('')||'<tr><td>Belum ada pembelian.</td></tr>'}</tbody></table></div>
 <div class="card"><h3>Riwayat pembayaran utang</h3><table class="tbl"><tbody>${pays.map((p,i)=>`<tr><td>${ts(p.createdAt)}</td><td>${esc(p.saleId)}</td><td>${rp(p.amount)}</td><td>${esc(p.userName)}</td><td><button class="btn s" data-b="${i}">Bukti</button></td></tr>`).join('')||'<tr><td>Belum ada pembayaran.</td></tr>'}</tbody></table></div>`;
 $('#bk').onclick=()=>go('customers');
 $('#view').onclick=e=>{const b=e.target;if(b.dataset.n)receipt(S[b.dataset.n]);if(b.dataset.b){const p=pays[+b.dataset.b],t=[STORE.name,STORE.addr,'BUKTI PEMBAYARAN UTANG','------------------------------','Tanggal: '+ts(p.createdAt),'Pelanggan: '+p.customerName,'Nota: '+p.saleId,'Dibayar: '+rp(p.amount),'Diterima oleh: '+p.userName,'Terima kasih!'].join('\n');
  const w=window.open('','_blank');w.document.write(`<pre style="font:14px monospace;width:300px">${esc(t)}</pre>`);w.document.close();w.print()}}}
/* ---------- RIWAYAT STOK ---------- */
async function vStockH(){const s=await getDocs(query(collection(db,'stock_movements'),orderBy('createdAt','desc'),limit(100)));
 $('#view').innerHTML=`<div class="bar"><h2>Riwayat stok</h2><button class="btn" id="bk">Kembali</button></div><table class="tbl"><thead><tr><th>Tanggal</th><th>Produk</th><th>Jenis</th><th>Perubahan</th><th>Stok akhir</th><th>Keterangan</th><th>Oleh</th></tr></thead><tbody>${s.docs.map(d=>d.data()).map(m=>`<tr><td>${ts(m.createdAt)}</td><td>${esc(m.productName)}</td><td>${m.type}</td><td>${m.changeGram>0?'+':''}${kg(m.changeGram)}</td><td>${kg(m.afterGram)}</td><td>${esc(m.note)}</td><td>${esc(m.userName)}</td></tr>`).join('')||'<tr><td colspan=7>Belum ada perubahan stok.</td></tr>'}</tbody></table>`;
 $('#bk').onclick=()=>go('products')}
/* ---------- AKUN KASIR ---------- */
async function vUsers(){if(!isOwner())return;const s=await getDocs(collection(db,'users')),U=s.docs.map(d=>({id:d.id,...d.data()}));
 $('#view').innerHTML=`<div class="bar"><h2>Kasir &amp; akun</h2><button class="btn g" id="nu">Tambah kasir</button></div><table class="tbl"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th></th></tr></thead><tbody>${U.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role==='owner'?'Pemilik':'Kasir'}</td><td><span class="tag ${u.active?'':'r'}">${u.active?'aktif':'nonaktif'}</span></td>
 <td><button class="btn s" data-e="${u.id}">Ubah nama</button> ${u.id!==me.uid?`<button class="btn s" data-t="${u.id}">${u.active?'Nonaktifkan':'Aktifkan'}</button> `:''}${u.email?`<button class="btn s" data-r="${u.id}">Reset sandi</button> `:''}<button class="btn s g" data-a="${u.id}">Aktivitas</button></td></tr>`).join('')}</tbody></table>
 <p class="mut">Akun nonaktif tidak bisa masuk. Akun Authentication tidak bisa dihapus dari frontend (hapus lewat Firebase Console bila perlu).</p>`;
 $('#nu').onclick=()=>{const d=$('#dlg');d.innerHTML=`<form id="uf"><h2>Tambah kasir</h2><input name="name" placeholder="Nama kasir" required><input name="email" type="email" placeholder="Email" required><input name="pw" type="password" minlength="6" placeholder="Kata sandi awal (min. 6 karakter)" required><div><button class="btn g">Buat akun</button> <button type="button" class="btn" onclick="dlg.close()">Batal</button></div></form>`;d.showModal();
  $('#uf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);let sec;
   try{sec=initializeApp(firebaseConfig,'sec'+Date.now());const sa=getAuth(sec),cr=await createUserWithEmailAndPassword(sa,f.get('email'),f.get('pw'));
    await setDoc(doc(db,'users',cr.user.uid),{name:f.get('name').trim(),email:f.get('email'),role:'cashier',active:true,createdAt:serverTimestamp()});await signOut(sa);d.close();go('users')}
   catch(x){err(x)}finally{if(sec)deleteApp(sec)}}};
 $('#view').onclick=async e=>{const b=e.target,u=k=>U.find(x=>x.id===b.dataset[k]);
  try{if(b.dataset.e){const n=prompt('Nama baru',u('e').name);if(n){await setDoc(doc(db,'users',b.dataset.e),{name:n.trim()},{merge:true});go('users')}}
  if(b.dataset.t){await setDoc(doc(db,'users',b.dataset.t),{active:!u('t').active},{merge:true});go('users')}
  if(b.dataset.r){await sendPasswordResetEmail(auth,u('r').email);alert('Email reset kata sandi dikirim ke '+u('r').email)}
  if(b.dataset.a){const q=await getDocs(query(collection(db,'sales'),where('cashierId','==',b.dataset.a),orderBy('createdAt','desc'),limit(30))),x=q.docs.map(d=>d.data()),d=$('#dlg');
   d.innerHTML=`<h2>Aktivitas ${esc(u('a').name)}</h2><p class="mut">${x.length} transaksi terakhir · ${rp(sum(x,s=>s.total))}</p><table class="tbl"><tbody>${x.map(s=>`<tr><td>${esc(s.noNota)}</td><td>${ts(s.createdAt)}</td><td>${rp(s.total)}</td></tr>`).join('')||'<tr><td>Belum ada transaksi.</td></tr>'}</tbody></table><p><button class="btn" onclick="dlg.close()">Tutup</button></p>`;d.showModal()}}catch(x){err(x)}}}
/* ---------- PENGATURAN ---------- */
async function vSettings(){if(!isOwner())return;$('#view').innerHTML=`<div class="bar"><h2>Pengaturan toko</h2></div><form class="card" id="sf" style="display:grid;gap:10px;max-width:460px"><input name="name" placeholder="Nama toko" value="${esc(STORE.name)}" required><input name="addr" placeholder="Alamat toko" value="${esc(STORE.addr)}" required><input name="tel" placeholder="Nomor telepon" value="${esc(STORE.tel)}" required><button class="btn g">Simpan pengaturan</button></form>`;
 $('#sf').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),d={name:f.get('name').trim(),addr:f.get('addr').trim(),tel:f.get('tel').trim()};
  try{await setDoc(doc(db,'settings','store'),d);Object.assign(STORE,d);alert('Pengaturan tersimpan. Nota berikutnya memakai data ini.')}catch(x){err(x)}}}
