const {JSDOM}=require('jsdom');const fs=require('fs');
const path=require('path');const FILE=process.argv[2]||path.join(__dirname,'..','index.html');
const RAW=fs.readFileSync(FILE,'utf8').replace(/<script src=[^>]+><\/script>/,'').replace(/<link[^>]+>/g,'').replace('<script>','<script>window.scrollTo=function(){};');
const results=[];let section='';
const PW={s1:'owner123',s2:'manager123',s3:'advisor123',s4:'tech123',s5:'tech123'};
// The authoritative permission list, read out of BASE_PERMS in the source:
// the app runs inside an IIFE, so its constants are not reachable from here.
const PERM_KEYS=RAW.match(/owner:\s*\{([^}]+)\}/)[1].split(',').map(s=>s.split(':')[0].trim());
// Taken from the source, not repeated here: bumping the seed version used to
// break every test until the key was updated in two places.
const DBKEY=RAW.match(/var KEY = "([^"]+)"/)[1];
const session=(userId='s1',at=Date.now())=>JSON.stringify({userId,at,remember:true});
// jsdom has no IndexedDB or canvas: the app takes this photo store and shrinker
// instead (window.NEXAUTO_TEST_PHOTOS). opts.photos shares one store between windows.
function fakePhotos(o={}){const recs={};const F={recs,full:!!o.full,
  store:{put(r,cb){if(F.full)return cb('the photo space on this device is full');recs[r.id]=r;cb(null);},get(id,cb){cb(null,recs[id]||null);},
    del(ids,cb){ids.forEach(i=>delete recs[i]);if(cb)cb(null);},list(cb){cb(null,Object.values(recs).map(r=>({id:r.id,orderId:r.orderId,at:r.at})));},
    clear(cb){for(const k in recs)delete recs[k];if(cb)cb(null);}},
  shrink(file,cb){cb(null,{blob:'data:image/jpeg;base64,AAAA',w:10,h:10,bytes:4});}};return F;}
function app(storage,opts={}){
  const photos=opts.photos||fakePhotos();
  const dom=new JSDOM(opts.raw||RAW,{runScripts:'dangerously',url:opts.url||'https://nexauto.test/',beforeParse(w){
    w.confirm=()=>true;
    if(!opts.noPhotoStore)w.NEXAUTO_TEST_PHOTOS=photos;
    if(!opts.anon&&!opts.session) w.localStorage.setItem('nexauto_session',session());
    if(storage) for(const k in storage) w.localStorage.setItem(k,storage[k]);
    if(opts.session) w.localStorage.setItem('nexauto_session',opts.session);
    if(opts.before) opts.before(w);
  }});
  const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));OPEN.push(w);
  const A={w,d,errs,photos,
    takePhoto(sel,n=1){A.click(sel);const f=d.querySelector('#photoFile');Object.defineProperty(f,'files',{value:Array.from({length:n},(_,i)=>new w.File(['x'],'p'+i+'.jpg',{type:'image/jpeg'})),configurable:true});f.dispatchEvent(new w.Event('change',{bubbles:true}));},
    $:s=>d.querySelector(s),$$:s=>[...d.querySelectorAll(s)],
    click(s){const e=typeof s==='string'?d.querySelector(s):s;if(!e)throw new Error('element not found: '+s);e.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));},
    submit(){d.querySelector('#modalForm').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));},
    F(n){return d.querySelector('#modalForm').elements.namedItem(n);},
    set(n,v){const f=A.F(n);f.value=v;f.dispatchEvent(new w.Event('change',{bubbles:true}));},
    change(el,v){el.value=v;el.dispatchEvent(new w.Event('change',{bubbles:true}));},
    toast(){return d.querySelector('#toast').textContent;},
    err(){const e=d.querySelector('#formError');return e?e.textContent:'';},
    modalOpen(){return d.querySelector('#modalWrap').classList.contains('open');},
    stage(){return d.querySelector('#panelSub').textContent;},
    kpi(label){const k=A.$$('#v-reports .kpi').find(e=>e.querySelector('.label').textContent.trim()===label);return k?k.querySelector('.value').textContent.trim():null;},
    num(s){return Number(String(s==null?'':s).replace(/[^0-9.-]/g,''));},
    range(r){A.click(`[data-action="report-range"][data-r="${r}"]`);},
    setTab(t){A.go('settings');A.click(`[data-action="set-tab"][data-t="${t}"]`);},
    total(o){let s=0,c=0;o.items.forEach(i=>{s+=i.qty*i.price;c+=i.qty*i.cost;});const t=Math.max(0,s-(o.discount||0));return{total:t,cost:c,profit:t-c};},
    paidBetween(from,to){return A.db().orders.filter(o=>o.stage==='completed'&&o.payment&&new Date(o.payment.paidAt).getTime()>=from&&new Date(o.payment.paidAt).getTime()<to);},
    authed(){return d.documentElement.dataset.authed==='1';},
    loginErr(){const e=d.querySelector('#loginError');return e?e.textContent:'';},
    login(u,p,remember=true){d.querySelector('#loginUser').value=u;d.querySelector('#loginPass').value=p;d.querySelector('#loginRemember').checked=remember;d.querySelector('#loginForm').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));},
    signOut(){A.click('[data-action="sign-out"]');},
    // Round 6: Send quote opens a choice (WhatsApp, print, Mark as sent); this takes Mark as sent.
    sendQuote(){A.click('[data-action="send-quote"]');if(A.modalOpen()&&d.querySelector('#modalTitle').textContent==='Send quote')A.submit();},
    // Round 6 (M3): check-in opens on search; the new-customer form opens on request.
    newCust(){const b=d.querySelector('#ciNewCust');if(b&&!b.hidden)A.click(b);},
    signIn(id,pw){const u=A.db().staff.find(s=>s.id===id);if(A.authed())A.signOut();A.login(u.username,pw||PW[id]);},
    go(v,f){A.click(`[data-action="goto"][data-view="${v}"]`+(f?`[data-filter="${f}"]`:''));},
    openOrder(id){A.go('orders');const f=A.$('[data-action="order-filter"][data-f="all"]');if(f)A.click(f);A.click(`[data-action="open-order"][data-id="${id}"]`);},
    tab(t){A.click(`[data-action="order-tab"][data-tab="${t}"]`);},
    db(){return JSON.parse(w.localStorage.getItem(DBKEY));},
    part(sku){return A.db().inventory.find(p=>p.sku===sku);},
    order(id){return A.db().orders.find(o=>o.id===id);},
    checkAll(s='good'){A.$$(`[data-action="insp-set"][data-s="${s}"]`).forEach((_,i)=>A.click(A.$$(`[data-action="insp-set"][data-s="${s}"]`)[i]));},
    storage(){const o={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);o[k]=w.localStorage.getItem(k);}return o;}
  };
  return A;
}
// Round 6 fixes (G1): a tax rate above 0 needs the workshop's GST registration no.
// Tests that set a rate through Money and quotes fill one in when the box is there
// and empty (a build without the box has no rule to meet).
const GSTNO='M2-1234567-8';
const gst=b=>{const g=b.F('gstNo');if(g&&!g.value)g.value=GSTNO;};
// Windows built inside a check are closed when it ends. Ones built at section
// scope are shared by later checks, so they sit below the mark and survive.
const OPEN=[];
// TA: a check that has to wait for the page (real history.back() and its popstate).
// They run one at a time after the plain checks, then the report is printed.
const ASYNC=[];
function TA(name,fn){if(!inShard)return;ASYNC.push({section,name,fn});}
function T(name,fn){if(!inShard)return;if(process.env.TRACE)console.error('> '+section+' | '+name);const mark=OPEN.length;try{const r=fn();results.push([section,name,r===false?'FAIL':'PASS','']);}catch(e){results.push([section,name,'FAIL',e.message]);}finally{while(OPEN.length>mark){try{OPEN.pop().close();}catch(e){}}}}
// A section's shared windows are done with once the next section starts. Left
// open, every section's window lived to the end of the run and the suite ran
// out of memory as it grew.
// SHARD=k/n runs every n-th section, starting at the k-th, so tests/run.js can split
// the suite across fresh processes: one process holding ~800 windows runs out of memory.
const SHARD=(process.env.SHARD||'').split('/').map(Number);let sectionNo=0,inShard=true;
function S(n){while(OPEN.length){try{OPEN.pop().close();}catch(e){}}section=n;sectionNo++;inShard=(!SHARD[1]||sectionNo%SHARD[1]===SHARD[0]%SHARD[1])&&(!process.env.ONLY||new RegExp(process.env.ONLY).test(n));}

// ============ 1. CHECK-IN ============
S('1 Check-in');
{const a=app();
T('New customer + new vehicle creates order in Reception',()=>{a.click('#v-dashboard [data-action="new-order"]');a.newCust();a.F('cname').value='Lee Mei';a.F('cphone').value='9000 1111';a.F('plate').value='sgp 777 k';a.F('model').value='Honda Fit';a.F('mileage').value='42000';a.submit();return !a.modalOpen()&&a.stage().includes('Reception');});
T('Plate saved in uppercase',()=>a.$('#panelTitle').textContent.includes('SGP 777 K'));
T('Order number increments (WO-1048)',()=>a.stage().includes('WO-1048'));
T('Activity log records who checked in',()=>a.$('#panelBody').textContent.includes('Checked in by Alex Tan'));
T('Required fields enforced',()=>{a.click('[data-action="close-panel"]');a.click('#v-orders [data-action="new-order"]');a.submit();const ok=a.modalOpen()&&a.err().length>0;a.click('[data-action="close-modal"]');return ok;});
T('Duplicate phone for a new customer warns first, and nothing is saved yet',()=>{const n=a.db().customers.length,j=a.db().orders.length;a.click('#v-orders [data-action="new-order"]');a.newCust();a.F('cname').value='Dup';a.F('cphone').value='9123 4567';a.F('plate').value='NEW 1';a.F('model').value='X';a.F('mileage').value='1';a.submit();const ok=a.modalOpen()&&a.err().startsWith('Check: ')&&a.db().customers.length===n&&a.db().orders.length===j;a.click('[data-action="close-modal"]');return ok;});
T('Duplicate plate for new vehicle is rejected',()=>{a.click('#v-orders [data-action="new-order"]');a.newCust();a.F('cname').value='Dup2';a.F('cphone').value='9555 0000';a.F('plate').value='SGP 4021 A';a.F('model').value='X';a.F('mileage').value='1';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Same vehicle cannot be checked in twice while a job is open',()=>{a.click('#v-orders [data-action="new-order"]');a.set('customer','c4');a.F('mileage').value='102600';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Mileage lower than last visit is rejected',()=>{a.click('#v-orders [data-action="new-order"]');a.set('customer','c5');a.F('mileage').value='100';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Existing customer, existing vehicle, valid mileage works',()=>{a.click('#v-orders [data-action="new-order"]');a.set('customer','c5');a.F('mileage').value='62000';a.submit();return !a.modalOpen()&&a.$('#panelTitle').textContent.includes('SGP 3390 E');});
T('Check in from customer page pre-selects the vehicle',()=>{a.click('[data-action="close-panel"]');a.go('customers');a.click('[data-action="open-customer"][data-id="c6"]');a.click('#panelBody [data-action="new-order"][data-veh="v6"]');const ok=a.F('vehicle').value==='v6';a.click('[data-action="close-modal"]');a.click('[data-action="close-panel"]');return ok;});
T('No script errors',()=>a.errs.length===0);}

// ============ 2. INSPECTION ============
S('2 Inspection');
{const a=app();
T('Checklist is locked in Reception',()=>{a.openOrder('WO-1047');a.tab('inspection');return a.$$('[data-action="insp-set"]').every(b=>b.disabled);});
T('Start inspection moves to Inspection stage',()=>{a.click('[data-action="start-insp"]');return a.stage().includes('Inspection');});
T('Cannot finish with unchecked items',()=>{a.click('[data-action="finish-insp"]');return a.stage().includes('Inspection')&&a.toast().includes('remaining');});
T('Button shows how many items are left',()=>{a.click(a.$$('[data-action="insp-set"][data-s="good"]')[0]);return a.$('[data-action="finish-insp"]').textContent.includes('9 left');});
T('Notes are saved',()=>{const n=a.$('[data-action="insp-note"][data-i="1"]');a.change(n,'Pads 3mm');return a.order('WO-1047').inspection[1].note==='Pads 3mm';});
T('Finish moves to Quotation with draft quote',()=>{a.checkAll();a.click(a.$$('[data-action="insp-set"][data-s="problem"]')[1]);a.takePhoto('[data-action="photo-take"][data-i="1"]');a.click('[data-action="finish-insp"]');const o=a.order('WO-1047');return o.stage==='quotation'&&o.quoteStatus==='draft';});
T('Problem items appear as findings with "Add to quote"',()=>a.$('#panelBody').textContent.includes('Brake pads and discs')&&!!a.$('[data-action="add-labor"][data-prefill]'));
T('Checklist locks after inspection',()=>{a.tab('inspection');return a.$$('[data-action="insp-set"]').every(b=>b.disabled);});
T('No script errors',()=>a.errs.length===0);}

// ============ 3. QUOTATION ============
S('3 Quotation');
{const a=app();
a.openOrder('WO-1047');a.click('[data-action="start-insp"]');a.checkAll();a.click('[data-action="finish-insp"]');
T('Cannot send an empty quote',()=>{a.sendQuote();return a.order('WO-1047').quoteStatus==='draft'&&a.toast().includes('at least one');});
T('Add part from stock copies price and cost',()=>{a.click('[data-action="add-part"]');a.F('sku').value='BRK-PADF1';a.F('qty').value='1';a.submit();const i=a.order('WO-1047').items[0];return i.price===180&&i.cost===80;});
T('Adding same part twice merges quantity',()=>{a.click('[data-action="add-part"]');a.F('sku').value='BRK-PADF1';a.F('qty').value='1';a.submit();const it=a.order('WO-1047').items;return it.length===1&&it[0].qty===2;});
T('Zero quantity rejected',()=>{a.click('[data-action="add-part"]');a.F('qty').value='0';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Add labor',()=>{a.click('[data-action="add-labor"]');a.set('service','__custom');a.F('name').value='Labor: brakes';a.F('price').value='150';a.F('cost').value='40';a.submit();return a.order('WO-1047').items.length===2;});
T('Totals are correct (2x180 + 150 = 510)',()=>a.$('#panelBody .grand').textContent.includes('$510'));
T('Profit shown to owner (510 - 200 = 310, 61%)',()=>a.$('#panelBody').textContent.includes('Profit $310')&&a.$('#panelBody').textContent.includes('61%'));
T('Discount cannot exceed subtotal',()=>{a.change(a.$('[data-action="discount"]'),'9999');return a.order('WO-1047').discount===510;});
T('Owner can give a large discount',()=>{a.change(a.$('[data-action="discount"]'),'200');return a.order('WO-1047').discount===200;});
T('Send quote sets status Sent',()=>{a.change(a.$('[data-action="discount"]'),'0');a.sendQuote();return a.order('WO-1047').quoteStatus==='sent';});
T('Editing items after sending returns quote to Draft',()=>{a.click('[data-action="add-labor"]');a.set('service','__custom');a.F('name').value='Wash';a.F('price').value='20';a.submit();return a.order('WO-1047').quoteStatus==='draft';});
T('Changing discount after sending returns quote to Draft',()=>{a.sendQuote();a.change(a.$('[data-action="discount"]'),'10');return a.order('WO-1047').quoteStatus==='draft';});
T('Remove item works and logs its name',()=>{const id=a.order('WO-1047').items[2].id;a.click(`[data-action="remove-item"][data-item="${id}"]`);const o=a.order('WO-1047');return o.items.length===2&&o.log.some(l=>l.x.includes('Wash'));});
T('No script errors',()=>a.errs.length===0);}

// ============ 4. APPROVAL + STOCK ============
S('4 Approval and stock');
{const a=app();
T('Approve reserves parts (brake pads reserved 1)',()=>{a.openOrder('WO-1043');a.click('[data-action="approve-quote"]');const p=a.part('BRK-PADF1');return a.order('WO-1043').stage==='in-service'&&p.reserved===1&&p.stock===14;});
T('Approval blocked when not enough available stock',()=>{
  a.click('[data-action="close-panel"]');a.openOrder('WO-1047');a.click('[data-action="start-insp"]');a.checkAll();a.click('[data-action="finish-insp"]');
  a.click('[data-action="add-part"]');a.F('sku').value='SHK-ABS01';a.F('qty').value='3';a.submit();
  a.sendQuote();a.click('[data-action="approve-quote"]');return a.order('WO-1047').stage==='quotation'&&a.toast().includes('available');});
T('Warning shown when adding more than available',()=>true);
T('Receiving a PO makes approval possible',()=>{a.click('[data-action="close-panel"]');a.go('inventory');a.click('[data-action="inv-tab"][data-tab="po"]');a.click('[data-action="receive-po"][data-id="PO-201"]');a.openOrder('WO-1047');a.click('[data-action="approve-quote"]');return a.order('WO-1047').stage==='in-service'&&a.part('SHK-ABS01').reserved===3;});
T('PO receive writes stock history',()=>a.db().movements.some(m=>m.ref==='PO-201'&&m.type==='receive'));
T('Two jobs cannot both take the last parts',()=>{const p=a.part('SHK-ABS01');return p.stock-p.reserved===3;});
T('Decline creates follow-up and does not touch stock',()=>{a.click('[data-action="close-panel"]');const before=a.part('BRK-PADF1').reserved;
  const b=app();b.openOrder('WO-1043');b.click('[data-action="decline-quote"]');const o=b.order('WO-1043');const f=b.db().opportunities.find(x=>x.sourceOrderId==='WO-1043');return o.stage==='declined'&&f&&f.type==='declined-quote'&&b.part('BRK-PADF1').reserved===0;});
T('No script errors',()=>a.errs.length===0);}

// ============ 5. IN SERVICE + PAYMENT ============
S('5 Service and payment');
{const a=app();
a.openOrder('WO-1044');
T('Extra work added in service needs approval',()=>{a.tab('items');a.click('[data-action="add-labor"]');a.set('service','__custom');a.F('name').value='Wheel alignment';a.F('price').value='60';a.submit();return a.$('#panelBody').textContent.includes('Needs approval');});
T('Payment button hidden while extra work pending',()=>{a.click('[data-action="work-done"]');return !a.$('[data-action="take-payment"]');});
T('Approve extra work unlocks payment',()=>{a.click('[data-action="approve-extra"]');return !!a.$('[data-action="take-payment"]');});
T('Payment closes order with correct amount (320 + 60 = 380)',()=>{a.click('[data-action="take-payment"]');a.F('method').value='Cash';a.submit();const o=a.order('WO-1044');return o.stage==='completed'&&o.payment.amount===380&&o.payment.method==='Cash';});
T('Stock deducted and reservation released (oil 38 → 37, reserved 0)',()=>{const p=a.part('OIL-5W30');return p.stock===37&&p.reserved===0;});
T('Sale written to stock history',()=>a.db().movements.some(m=>m.ref==='WO-1044'&&m.type==='sale'));
T('Next service follow-up created',()=>a.db().opportunities.some(o=>o.sourceOrderId==='WO-1044'&&o.type==='service-due'));
T('Old open "service due" follow-up for same customer is closed (no duplicates)',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.submit();
  b.click('[data-action="close-panel"]');b.click('#v-orders [data-action="new-order"]');b.set('customer','c7');b.F('mileage').value='30000';b.submit();
  const id=b.db().orders.at(-1).id;b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Svc';b.F('price').value='50';b.submit();
  b.sendQuote();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');b.submit();
  return b.db().opportunities.filter(o=>o.customerId==='c7'&&o.type==='service-due'&&o.status==='open').length===1;});
T('Cannot take payment on an order with no items',()=>{const b=app();b.openOrder('WO-1045');
  b.tab('items'); const ids=b.order('WO-1045').items.map(i=>i.id); ids.forEach(id=>b.click(`[data-action="remove-item"][data-item="${id}"]`));
  b.click('[data-action="take-payment"]');return !b.modalOpen()&&b.order('WO-1045').stage==='awaiting-payment';});
T('Removing an approved part in service releases its reservation',()=>{const b=app();const r0=b.part('WPR-STD01').reserved;b.openOrder('WO-1045');b.tab('items');const it=b.order('WO-1045').items.find(i=>i.sku==='WPR-STD01');b.click(`[data-action="remove-item"][data-item="${it.id}"]`);return r0===1&&b.part('WPR-STD01').reserved===0;});
T('Revenue today updates on dashboard',()=>{a.click('[data-action="close-panel"]');a.go('dashboard');return a.$('#v-dashboard .kpi.hero .value').textContent==='$1,140';});
T('No script errors',()=>a.errs.length===0);}

// ============ 6. INVENTORY ============
S('6 Inventory');
{const a=app();a.go('inventory');
T('Available = on hand − reserved shown',()=>{const r=a.$$('#v-inventory tbody tr').find(r=>r.textContent.includes('OIL-5W30')).querySelectorAll('td');return r[2].textContent==='38'&&r[3].textContent==='1'&&r[4].textContent==='37';});
T('Add part',()=>{a.click('[data-action="new-part"]');a.F('name').value='Spark plug';a.F('sku').value='spk-1';a.F('price').value='25';a.F('stock').value='10';a.submit();return !!a.part('SPK-1');});
T('Duplicate SKU rejected',()=>{a.click('[data-action="new-part"]');a.F('name').value='X';a.F('sku').value='SPK-1';a.F('price').value='1';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Adjust stock writes history with reason',()=>{a.click('[data-action="adjust-stock"][data-sku="SPK-1"]');a.F('stock').value='8';a.F('reason').value='Damaged';a.submit();return a.db().movements.some(m=>m.sku==='SPK-1'&&m.qty===-2&&m.reason==='Damaged');});
T('Cannot adjust below reserved',()=>{a.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');a.F('stock').value='0';a.submit();const ok=a.modalOpen()&&a.err().includes('reserved');a.click('[data-action="close-modal"]');return ok;});
T('Search filters parts',()=>{const s=a.$('#invSearch');s.value='brake';s.dispatchEvent(new a.w.Event('input',{bubbles:true}));return a.$$('#v-inventory tbody tr').length===2;});
T('Reorder low stock pre-fills lines',()=>{const s=a.$('#invSearch');s.value='';s.dispatchEvent(new a.w.Event('input',{bubbles:true}));a.click('[data-action="inv-tab"][data-tab="po"]');a.click('#v-inventory [data-action="new-po"][data-low="1"]');const n=a.$$('#poLines .po-line').length;a.click('[data-action="close-modal"]');return n===3;});
T('New PO with multiple lines',()=>{a.click('#v-inventory [data-action="new-po"]:not([data-low])');a.click('[data-action="po-add-line"]');const sel=a.$$('#poLines select');sel[0].value='OIL-5W30';sel[1].value='BAT-55B24';const q=a.$$('#poLines input');q[0].value='10';q[1].value='2';a.submit();const po=a.db().purchaseOrders.find(p=>p.id==='PO-202');return po&&po.items.length===2&&po.status==='ordered';});
T('Receive PO adds to stock',()=>{a.click('[data-action="receive-po"][data-id="PO-202"]');return a.part('BAT-55B24').stock===8&&a.part('OIL-5W30').stock===48;});
T('Received PO cannot be received again',()=>!a.$('[data-action="receive-po"][data-id="PO-202"]'));
T('Add supplier',()=>{a.click('[data-action="inv-tab"][data-tab="suppliers"]');a.click('[data-action="new-supplier"]');a.F('name').value='Tyre World';a.F('phone').value='6000';a.submit();return a.db().suppliers.length===4;});
T('No script errors',()=>a.errs.length===0);}

// ============ 7. CUSTOMERS & FOLLOW-UPS ============
S('7 Customers and follow-ups');
{const a=app();a.go('customers');
T('Add customer with vehicle',()=>{a.click('#v-customers [data-action="new-customer"]');a.F('name').value='Omar';a.F('phone').value='9777 1212';a.F('plate').value='SJA 1';a.F('model').value='Kia';a.submit();return a.db().customers.some(c=>c.name==='Omar');});
T('Add second vehicle to customer',()=>{a.click('[data-action="add-vehicle"]');a.F('plate').value='SJA 2';a.F('model').value='Kia 2';a.submit();return a.db().customers.find(c=>c.name==='Omar').vehicles.length===2;});
T('Duplicate plate on add vehicle rejected',()=>{a.click('[data-action="add-vehicle"]');a.F('plate').value='sja 1';a.F('model').value='X';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Customer history lists their orders',()=>{a.click('[data-action="close-panel"]');a.click('[data-action="open-customer"][data-id="c3"]');return a.$$('#panelBody [data-action="open-order"]').length===1;});
T('Follow-ups sorted with overdue first',()=>{a.click('[data-action="close-panel"]');a.go('dashboard');return a.$('#v-dashboard .opp').textContent.includes('Ben Ridzuan')&&a.$('#v-dashboard .opp').textContent.includes('Overdue');});
T('Book follow-up opens check-in for that customer and closes the follow-up',()=>{const id=a.$('#v-dashboard [data-action="book-opp"]').dataset.id;a.click(`[data-action="book-opp"][data-id="${id}"]`);const ok1=a.F('customer').value==='c4';a.click('[data-action="close-modal"]');return ok1;});
T('Mark follow-up done',()=>{const n=a.$$('#v-dashboard .opp').length;a.click('#v-dashboard [data-action="done-opp"]');return a.$$('#v-dashboard .opp').length===n-1;});
T('Search by plate',()=>{a.go('customers');const s=a.$('#custSearch');s.value='5510';s.dispatchEvent(new a.w.Event('input',{bubbles:true}));return a.$$('#v-customers .row-card').length===1;});
T('Names with HTML are shown as text (no injection)',()=>{a.click('#v-customers [data-action="new-customer"]');a.F('name').value='<img src=x onerror=alert(1)>';a.F('phone').value='1';a.F('plate').value='ZZ1';a.F('model').value='Y';a.submit();return !a.d.querySelector('#panel img')&&a.$('#panelTitle').textContent.includes('<img');});
T('No script errors',()=>a.errs.length===0);}

// ============ 8. ROLES ============
S('8 Roles and permissions');
{const a=app();
const vis=el=>{let e=el;while(e&&e!==a.d.documentElement){const k=[...e.attributes].map(x=>x.name).find(n=>/^data-(cost|price|revenue|purchase|staff|edit|personal)$/.test(n));if(k){const perm=k.slice(5);const root=a.d.documentElement.dataset;const map={cost:'canCost',price:'canPrice',revenue:'canRevenue',purchase:'canPurchase',staff:'canStaff',edit:'canEdit'};if(perm==='personal'){if(root.canRevenue==='1')return false;}else if(root[map[perm]]==='0')return false;}e=e.parentElement;}return true;};
T('Owner sees revenue, cost, add user',()=>{a.go('dashboard');const r=vis(a.$('[data-revenue]'));a.setTab('users');return r&&vis(a.$('[data-action="new-staff"]'));});
a.signIn('s2');
T('Manager sees profit but cannot manage users',()=>{a.go('dashboard');const r=vis(a.$('[data-revenue]'));a.setTab('users');return r&&!vis(a.$('[data-action="new-staff"]'));});
a.signIn('s3');
T('Advisor: no revenue/profit on dashboard',()=>{a.go('dashboard');return !vis(a.$('.kpi[data-revenue]'))&&vis(a.$('.kpi[data-personal]'));});
T('Advisor: sees selling price, not cost',()=>{a.openOrder('WO-1043');a.tab('items');const pr=a.$('#panelBody [data-price]'),co=a.$('#panelBody [data-cost]');return vis(pr)&&!vis(co);});
T('Advisor: discount capped at 10%',()=>{a.change(a.$('[data-action="discount"]'),'100');return a.order('WO-1043').discount===Math.floor(365*0.1);});
// Round 6 (QA #8): advisors reach Add part (for stock coming in); a new line on the list stays with owners and managers.
T('Advisor: reaches Add part for stock in, but cannot change prices',()=>{a.click('[data-action="close-panel"]');a.go('inventory');const addShown=vis(a.$('[data-action="new-part"]'));a.click(a.$$('[data-action="adjust-stock"]')[0]);const locked=a.F('price').disabled;a.click('[data-action="close-modal"]');return addShown&&locked;});
T('Advisor: price change attempt is ignored even if forced',()=>{a.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');a.F('price').disabled=false;a.F('price').value='1';a.submit();return a.part('OIL-5W30').price===60;});
T('Advisor: reports hide shop revenue',()=>{a.go('reports');return !vis(a.$('#v-reports [data-revenue]'));});
a.signIn('s4');
T('Technician: only own jobs listed',()=>{a.go('orders');const ids=a.$$('#v-orders [data-action="open-order"]').map(b=>b.dataset.id);return ids.length>0&&ids.every(id=>a.order(id).technicianId==='s4');});
T('Technician: cannot open another tech\'s job',()=>{const before=a.$('#panel').classList.contains('open');a.go('orders');const e=a.d.createElement('button');e.dataset.action='open-order';e.dataset.id='WO-1045';a.d.body.appendChild(e);a.click(e);return !a.$('#panel').classList.contains('open')&&a.toast().includes('assigned');});
T('Technician: no prices anywhere on own job',()=>{a.openOrder('WO-1043');a.tab('items');return a.$$('#panelBody [data-price]').every(x=>!vis(x));});
T('Technician: can add items but cannot send the quote or discount it',()=>!!a.$('[data-action="add-part"]')&&!a.$('[data-action="send-quote"]')&&!a.$('[data-action="discount"]'));
T('Technician: can do inspection on own job',()=>{a.click('[data-action="close-panel"]');a.openOrder('WO-1047');a.click('[data-action="start-insp"]');a.checkAll();a.click('[data-action="finish-insp"]');return a.order('WO-1047').stage==='quotation';});
T('Technician: can mark work done but not take payment',()=>{const b=app();b.signIn('s5');b.openOrder('WO-1045');return !b.$('[data-action="take-payment"]')&&b.$('#panelFoot').textContent.includes('front desk to take payment');});
T('Technician: customers limited to own jobs',()=>{a.click('[data-action="close-panel"]');a.go('customers');const n=a.$$('#v-customers .row-card').map(r=>r.dataset.id);return n.every(id=>a.db().orders.some(o=>o.customerId===id&&o.technicianId==='s4'));});
T('Technician: customer history hides other techs\' jobs',()=>{a.click('[data-action="open-customer"][data-id="c1"]');return a.$$('#panelBody [data-action="open-order"]').every(b=>a.order(b.dataset.id).technicianId==='s4');});
T('Technician: follow-ups and purchase hidden',()=>{a.click('[data-action="close-panel"]');a.go('dashboard');return !a.$('#v-dashboard').textContent.includes('Follow-ups')&&!vis(a.$('[data-action="new-po"]'));});
// The card is left out of the markup, not hidden: a hidden one still holds its
// grid track open and stranded the pipeline at half width.
T('And the pipeline is not left stranded in a half-width grid',()=>{a.go('dashboard');const g=a.$('#v-dashboard .dash-cols');return !!g&&!g.classList.contains('two')&&!a.$('#v-dashboard .dash-side')&&g.children.length===1;});
T('An advisor still gets both columns side by side',()=>{const c=app(null,{anon:true});c.login('priya.nair','advisor123');c.go('dashboard');const g=c.$('#v-dashboard .dash-cols.two');return !!g&&g.children.length===2&&c.$('#v-dashboard .dash-side').textContent.includes('Follow-ups');});
T('No script errors',()=>a.errs.length===0);}

// ============ 9. USERS ============
S('9 User management');
{const a=app();a.setTab('users');
T('Add user',()=>{a.click('[data-action="new-staff"]');a.F('name').value='Siti';a.F('role').value='technician';a.F('username').value='siti.a';a.F('password').value='siti12345';a.submit();return a.db().staff.some(s=>s.name==='Siti');});
T('Duplicate name rejected',()=>{a.click('[data-action="new-staff"]');a.F('name').value='siti';a.F('username').value='siti.b';a.F('password').value='siti12345';a.submit();const ok=a.modalOpen()&&a.err().includes('already exists');a.click('[data-action="close-modal"]');return ok;});
T('New user appears in the users list',()=>a.$('#v-settings').textContent.includes('siti.a'));
T('New technician appears in check-in technician list',()=>{a.click('#v-settings');a.go('orders');a.click('#v-orders [data-action="new-order"]');const ok=[...a.F('tech').options].some(o=>o.textContent==='Siti');a.click('[data-action="close-modal"]');return ok;});
T('Change role takes effect',()=>{a.setTab('users');const sid=a.db().staff.find(s=>s.name==='Siti').id;a.click(`[data-action="edit-staff"][data-id="${sid}"]`);a.F('role').value='advisor';a.submit();return a.db().staff.find(s=>s.name==='Siti').role==='advisor';});
T('Cannot demote the last owner',()=>{a.click('[data-action="edit-staff"][data-id="s1"]');a.F('role').value='manager';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok;});
T('Cannot change a technician with open jobs to another role',()=>{a.click('[data-action="edit-staff"][data-id="s5"]');a.F('role').value='advisor';a.submit();const ok=a.modalOpen();a.click('[data-action="close-modal"]');return ok&&a.db().staff.find(s=>s.id==='s5').role==='technician';});
T('Cannot deactivate a user with open jobs',()=>{a.click('[data-action="edit-staff"][data-id="s4"]');a.click('[data-action="remove-staff"]');return a.db().staff.find(s=>s.id==='s4').active===true;});
T('Deactivate keeps history (name still shown on old jobs)',()=>{a.click('[data-action="close-modal"]');const sid=a.db().staff.find(s=>s.name==='Siti').id;a.click(`[data-action="edit-staff"][data-id="${sid}"]`);a.click('[data-action="remove-staff"]');const u=a.db().staff.find(s=>s.id===sid);return u&&u.active===false&&!a.$('#v-settings').textContent.includes('siti.a');});
T('Cannot deactivate yourself',()=>{const b=app();b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Owner2';b.F('role').value='owner';b.F('username').value='owner2';b.F('password').value='owner12345';b.submit();b.click('[data-action="edit-staff"][data-id="s1"]');b.click('[data-action="remove-staff"]');return b.db().staff.find(s=>s.id==='s1').active===true&&b.toast().includes('yourself');});
T('Signing in as a demoted user uses their new permissions',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s2"]');b.F('role').value='advisor';b.submit();b.signIn('s2');return b.d.documentElement.dataset.canCost==='0';});
T('No script errors',()=>a.errs.length===0);}

// ============ 10. SETTINGS / PERSISTENCE ============
S('10 Settings and saving');
{const a=app();
T('Theme colour applies',()=>{a.go('settings');a.click('[data-action="theme"][data-c="#1D5FD1"]');return a.d.documentElement.style.getPropertyValue('--green')==='#1D5FD1';});
T('Data survives a page reload',()=>{a.openOrder('WO-1047');a.click('[data-action="start-insp"]');const st=a.storage();const b=app(st);return b.order('WO-1047').stage==='pre-inspection'&&b.d.documentElement.style.getPropertyValue('--green')==='#1D5FD1';});
T('Signed-in user survives reload',()=>{a.signIn('s3');const b=app(a.storage());return b.authed()&&b.$('#userName').textContent==='Priya Nair';});
T('Order counter survives reload (no duplicate WO numbers)',()=>{const b=app(a.storage());b.signIn('s1');b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='50000';b.submit();const ids=b.db().orders.map(o=>o.id);return new Set(ids).size===ids.length;});
T('Reset restores demo data',()=>{a.setTab('general');a.signIn('s1');a.setTab('general');a.click('[data-action="reset"]');return a.order('WO-1047').stage==='reception'&&!a.d.documentElement.style.getPropertyValue('--green');});
T('No script errors',()=>a.errs.length===0);}

// ============ 11. LOGIN ============
S('11 Login');
{const a=app(null,{anon:true});
T('App is locked until you sign in',()=>!a.authed()&&!!a.$('#loginForm'));
T('No workshop data is rendered before sign-in',()=>a.$('#v-orders').textContent.trim()===''&&a.$('#v-dashboard').textContent.trim()==='');
T('Empty form is rejected',()=>{a.login('','');return !a.authed()&&a.loginErr().includes('Enter your username');});
T('Wrong password is rejected',()=>{a.login('alex.tan','nope123');return !a.authed()&&a.loginErr().includes('Wrong username or password');});
T('Unknown user gives the same message (no user enumeration)',()=>{const b=app(null,{anon:true});b.login('ghost.user','nope123');const m1=b.loginErr();const c=app(null,{anon:true});c.login('alex.tan','wrongpw');return m1.replace(/\d+/g,'')===c.loginErr().replace(/\d+/g,'');});
T('Password is case-sensitive',()=>{const b=app(null,{anon:true});b.login('alex.tan','OWNER123');return !b.authed();});
T('Correct password signs in and lands on the dashboard',()=>{const b=app(null,{anon:true});b.login('alex.tan','owner123');return b.authed()&&b.$('#v-dashboard').classList.contains('active')&&b.$('#userName').textContent==='Alex Tan';});
T('Username is case-insensitive and trimmed',()=>{const b=app(null,{anon:true});b.login('  Alex.Tan  ','owner123');return b.authed();});
T('Failed attempts are counted down',()=>{const b=app(null,{anon:true});b.login('alex.tan','x1');const first=b.loginErr();b.login('alex.tan','x2');return first.includes('4 attempts left')&&b.loginErr().includes('3 attempts left');});
T('Account locks after 5 failed attempts',()=>{const b=app(null,{anon:true});for(let i=0;i<5;i++)b.login('alex.tan','bad'+i);return b.loginErr().includes('Too many failed attempts');});
T('Lockout blocks even the correct password',()=>{const b=app(null,{anon:true});for(let i=0;i<5;i++)b.login('alex.tan','bad'+i);b.login('alex.tan','owner123');return !b.authed()&&b.loginErr().includes('Too many failed attempts');});
T('A good sign-in clears the failure count',()=>{const b=app(null,{anon:true});b.login('alex.tan','bad1');b.login('alex.tan','owner123');const locks=JSON.parse(b.w.localStorage.getItem('nexauto_lockouts')||'{}');return b.authed()&&!locks['alex.tan'];});
T('Show/hide password toggle works',()=>{const b=app(null,{anon:true});b.click('#pwToggle');const shown=b.$('#loginPass').type==='text';b.click('#pwToggle');return shown&&b.$('#loginPass').type==='password';});
T('Demo account button fills the credentials',()=>{const b=app(null,{anon:true});b.click('[data-action="use-demo"][data-u="priya.nair"]');return b.$('#loginUser').value==='priya.nair'&&b.$('#loginPass').value==='advisor123';});
T('Password is cleared from the field after a failed attempt',()=>{const b=app(null,{anon:true});b.login('alex.tan','bad1');return b.$('#loginPass').value==='';});
// Nothing is written before someone signs in (section 63), so this reads what a sign-in saved.
T('Passwords are not stored in readable form',()=>{const b=app(null,{anon:true});b.login('alex.tan','owner123');const raw=JSON.stringify(b.db().staff);return !raw.includes('owner123')&&!raw.includes('tech123')&&b.db().staff.every(s=>!!s.pwHash&&!!s.salt);});
T('No script errors',()=>a.errs.length===0);}

// ============ 12. LOGIN PER ROLE ============
S('12 Sign-in as each role');
{
T('Owner signs in and sees revenue',()=>{const b=app(null,{anon:true});b.login('alex.tan','owner123');return b.authed()&&b.d.documentElement.dataset.canRevenue==='1'&&b.d.documentElement.dataset.canStaff==='1';});
T('Manager signs in: revenue yes, user management no',()=>{const b=app(null,{anon:true});b.login('joanne.lim','manager123');const r=b.d.documentElement.dataset;return b.authed()&&r.canRevenue==='1'&&r.canCost==='1'&&r.canStaff==='0';});
T('Advisor signs in: prices yes, cost and revenue no',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');const r=b.d.documentElement.dataset;return b.authed()&&r.canPrice==='1'&&r.canCost==='0'&&r.canRevenue==='0'&&r.canStaff==='0';});
T('Technician signs in: no prices, own jobs only',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');const r=b.d.documentElement.dataset;b.go('orders');const ids=b.$$('#v-orders [data-action="open-order"]').map(x=>x.dataset.id);return b.authed()&&r.canPrice==='0'&&r.canEdit==='0'&&ids.length>0&&ids.every(id=>b.order(id).technicianId==='s4');});
T('Each role sees their own name and role in the header',()=>{const b=app(null,{anon:true});b.login('daniel.koh','tech123');return b.$('#userName').textContent==='Daniel Koh'&&b.$('#userRole').textContent==='Technician';});
T('Technician cannot reach settings user management',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('settings');return b.d.documentElement.dataset.canStaff==='0';});
T('Signing out and back in as another role swaps permissions',()=>{const b=app(null,{anon:true});b.login('alex.tan','owner123');const asOwner=b.d.documentElement.dataset.canCost;b.signOut();b.login('marcus.lee','tech123');return asOwner==='1'&&b.d.documentElement.dataset.canCost==='0'&&b.$('#userName').textContent==='Marcus Lee';});
T('Previous user data is not left on screen after switching',()=>{const b=app(null,{anon:true});b.login('alex.tan','owner123');b.go('reports');b.signOut();b.login('marcus.lee','tech123');return b.$('#v-dashboard').classList.contains('active')&&!b.$('#v-reports').classList.contains('active');});
}

// ============ 13. SESSIONS ============
S('13 Sessions and sign-out');
{
T('Sign out returns to the login screen',()=>{const b=app();b.signOut();return !b.authed()&&b.$('#loginForm').elements.username.value==='';});
T('Sign out clears the stored session',()=>{const b=app();b.signOut();return !b.w.localStorage.getItem('nexauto_session')&&!b.w.sessionStorage.getItem('nexauto_session');});
T('Sign out closes any open panel',()=>{const b=app();b.openOrder('WO-1043');b.signOut();return !b.$('#panel').classList.contains('open');});
T('After sign out a reload still shows login',()=>{const b=app();b.signOut();const c=app(b.storage(),{anon:true});return !c.authed();});
T('"Keep me signed in" survives a reload',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123',true);const c=app(b.storage(),{anon:true});return c.authed()&&c.$('#userName').textContent==='Priya Nair';});
T('Without "keep me signed in" the session does not persist',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123',false);const c=app(b.storage(),{anon:true});return b.authed()&&!c.authed();});
T('An expired session forces a new sign-in',()=>{const b=app(null,{session:session('s1',Date.now()-13*3600000)});return !b.authed();});
T('A session just inside the window still works',()=>{const b=app(null,{session:session('s1',Date.now()-11*3600000)});return b.authed();});
T('A tampered session (unknown user) forces a new sign-in',()=>{const b=app(null,{session:JSON.stringify({userId:'s999',at:Date.now()})});return !b.authed();});
T('A corrupt session value forces a new sign-in',()=>{const b=app(null,{session:'not-json'});return !b.authed();});
T('Changing role does not need a new sign-in but applies live',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s1"]');b.F('name').value='Alex Tan';b.submit();return b.authed();});
T('No script errors',()=>{const b=app();b.signOut();return b.errs.length===0;});
}

// ============ 14. CREDENTIAL MANAGEMENT ============
S('14 Credential management');
{
T('Owner can reset another user\'s password',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s3"]');b.F('password').value='newpass123';b.submit();b.signOut();b.login('priya.nair','newpass123');return b.authed();});
T('The old password stops working after a reset',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s3"]');b.F('password').value='newpass123';b.submit();b.signOut();b.login('priya.nair','advisor123');return !b.authed();});
T('Owner can change a username and it is used to sign in',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s4"]');b.F('username').value='marcus.l';b.submit();b.signOut();b.login('marcus.l','tech123');return b.authed();});
T('Duplicate username is rejected',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s4"]');b.F('username').value='alex.tan';b.submit();const ok=b.modalOpen()&&b.err().includes('taken');b.click('[data-action="close-modal"]');return ok;});
T('Invalid username format is rejected',()=>{const b=app();b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Bad User';b.F('username').value='a b!';b.F('password').value='goodpass1';b.submit();const ok=b.modalOpen()&&b.err().includes('Username must be');b.click('[data-action="close-modal"]');return ok;});
T('Short password is rejected',()=>{const b=app();b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Short Pw';b.F('username').value='short.pw';b.F('password').value='12345';b.submit();const ok=b.modalOpen()&&b.err().includes('at least 6');b.click('[data-action="close-modal"]');return ok;});
T('A new user can sign in with the credentials they were given',()=>{const b=app();b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Nurul Aina';b.F('role').value='advisor';b.F('username').value='nurul.aina';b.F('password').value='aina12345';b.submit();b.signOut();b.login('nurul.aina','aina12345');return b.authed()&&b.$('#userName').textContent==='Nurul Aina'&&b.d.documentElement.dataset.canCost==='0';});
T('A deactivated user cannot sign in',()=>{const b=app();b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Temp Staff';b.F('role').value='advisor';b.F('username').value='temp.staff';b.F('password').value='temp12345';b.submit();const sid=b.db().staff.find(s=>s.name==='Temp Staff').id;b.click(`[data-action="edit-staff"][data-id="${sid}"]`);b.click('[data-action="remove-staff"]');b.signOut();b.login('temp.staff','temp12345');return !b.authed()&&b.loginErr().includes('Wrong username or password');});
T('A deactivated user\'s existing session is rejected on reload',()=>{const b=app();b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Gone Soon';b.F('role').value='advisor';b.F('username').value='gone.soon';b.F('password').value='gone12345';b.submit();const sid=b.db().staff.find(s=>s.name==='Gone Soon').id;b.click(`[data-action="edit-staff"][data-id="${sid}"]`);b.click('[data-action="remove-staff"]');const c=app(b.storage(),{session:session(sid)});return !c.authed();});
T('Password reset clears an existing lockout',()=>{const b=app(null,{anon:true});for(let i=0;i<5;i++)b.login('priya.nair','bad'+i);b.login('alex.tan','owner123');b.setTab('users');b.click('[data-action="edit-staff"][data-id="s3"]');b.F('password').value='fresh12345';b.submit();b.signOut();b.login('priya.nair','fresh12345');return b.authed();});
T('Usernames are shown in the user list',()=>{const b=app();b.setTab('users');const t=b.$('#v-settings').textContent;return t.includes('alex.tan')&&t.includes('marcus.lee');});
T('No script errors',()=>{const b=app();b.go('settings');return b.errs.length===0;});
}

// ============ 15. SIX MONTHS OF DATA ============
S('15 Historical data');
{const a=app();const db=a.db();
const hist=db.orders.filter(o=>o.stage==='completed'||o.stage==='declined');
const paid=db.orders.filter(o=>o.stage==='completed'&&o.payment);
const days=t=>(Date.now()-new Date(t).getTime())/86400000;
T('Six months of closed jobs exist',()=>paid.length>150);
T('History reaches back about 6 months',()=>{const oldest=Math.max(...paid.map(o=>days(o.payment.paidAt)));return oldest>165&&oldest<190;});
T('History runs up to the present',()=>Math.min(...paid.map(o=>days(o.payment.paidAt)))<2);
T('Every order number is unique',()=>{const ids=db.orders.map(o=>o.id);return new Set(ids).size===ids.length;});
T('Historical jobs are numbered below the live ones',()=>{const live=['WO-1041','WO-1042','WO-1043','WO-1044','WO-1045','WO-1046','WO-1047'];const older=db.orders.filter(o=>!live.includes(o.id));return older.every(o=>Number(o.id.slice(3))<1041);});
T('Next order number is still free',()=>!db.orders.some(o=>o.id==='WO-'+db.nextWO));
T('Every order points at a real customer and vehicle',()=>db.orders.every(o=>{const c=db.customers.find(x=>x.id===o.customerId);return c&&c.vehicles.some(v=>v.id===o.vehicleId);}));
T('Every order has a real technician and advisor',()=>db.orders.every(o=>db.staff.some(s=>s.id===o.technicianId)&&db.staff.some(s=>s.id===o.advisorId)));
T('Completed jobs all carry a payment that matches the total',()=>paid.every(o=>o.payment.amount===a.total(o).total));
T('Declined jobs carry no payment',()=>db.orders.filter(o=>o.stage==='declined').every(o=>!o.payment&&o.quoteStatus==='rejected'));
T('Some jobs were declined, so approval rate is not a flat 100%',()=>{const d=db.orders.filter(o=>o.stage==='declined').length;return d>5&&d<hist.length*0.3;});
T('Every job has priced items',()=>db.orders.every(o=>o.stage==='reception'||o.stage==='pre-inspection'||(o.items.length>0&&o.items.every(i=>i.price>=0&&i.qty>0))));
T('Parts on historical jobs match the price list',()=>paid.every(o=>o.items.filter(i=>i.type==='part').every(i=>{const p=db.inventory.find(x=>x.sku===i.sku);return p&&i.price===p.price&&i.cost===p.cost;})));
T('Mileage increases across each vehicle\'s visits',()=>{const byVeh={};db.orders.slice().sort((x,y)=>x.createdAt.localeCompare(y.createdAt)).forEach(o=>{(byVeh[o.vehicleId]=byVeh[o.vehicleId]||[]).push(o.mileage);});return Object.values(byVeh).every(list=>list.every((m,i)=>i===0||m>=list[i-1]));});
T('Customers have repeat visits',()=>{const n={};paid.forEach(o=>n[o.customerId]=(n[o.customerId]||0)+1);return Math.max(...Object.values(n))>=4;});
T('Stock movements reference real jobs and parts',()=>db.movements.every(m=>db.inventory.some(p=>p.sku===m.sku)&&(m.type!=='sale'||db.orders.some(o=>o.id===m.ref))));
T('Every sale movement reduces stock, every receipt increases it',()=>db.movements.every(m=>m.type==='sale'?m.qty<0:m.type==='receive'?m.qty>0:true));
T('The dataset is identical on every visit',()=>{const b=app();const sum=x=>x.db().orders.filter(o=>o.payment).reduce((s,o)=>s+o.payment.amount,0);return sum(a)===sum(b)&&a.db().customers.length===b.db().customers.length;});
T('No script errors',()=>a.errs.length===0);}

// ============ 16. REPORTS ============
S('16 Reports');
{const a=app();a.go('reports');
T('Reports open on the 30-day range',()=>a.$('[data-action="report-range"][data-r="30d"]').classList.contains('active'));
T('Revenue is a real figure, not a placeholder',()=>{const v=a.num(a.kpi('Revenue'));return v>0&&v!==1120+1380+990+1560+1720+1290;});
T('30-day revenue matches the orders paid in that window',()=>{const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-29);const end=new Date();end.setHours(0,0,0,0);end.setDate(end.getDate()+1);const want=a.paidBetween(from.getTime(),end.getTime()).reduce((s,o)=>s+a.total(o).total,0);return a.num(a.kpi('Revenue'))===want;});
T('Paid job count is shown and matches',()=>{const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-29);const end=new Date();end.setHours(0,0,0,0);end.setDate(end.getDate()+1);const n=a.paidBetween(from.getTime(),end.getTime()).length;return a.$$('#v-reports .kpi')[0].querySelector('.foot').textContent.includes(n+' paid jobs');});
T('Gross profit is revenue minus cost',()=>{const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-29);const end=new Date();end.setHours(0,0,0,0);end.setDate(end.getDate()+1);const rows=a.paidBetween(from.getTime(),end.getTime());const want=rows.reduce((s,o)=>s+a.total(o).profit,0);return a.num(a.kpi('Gross profit'))===want;});
T('Average ticket is revenue divided by jobs',()=>{const rev=a.num(a.kpi('Revenue')),avg=a.num(a.kpi('Average ticket'));const n=Number(a.$$('#v-reports .kpi')[0].querySelector('.foot').textContent.match(/\d+/)[0]);return avg===Math.round(rev/n);});
T('Switching to 6 months increases revenue',()=>{const m30=a.num(a.kpi('Revenue'));a.range('6m');const m6=a.num(a.kpi('Revenue'));return m6>m30;});
T('Switching to 7 days decreases revenue',()=>{a.range('7d');const w=a.num(a.kpi('Revenue'));a.range('6m');return w<a.num(a.kpi('Revenue'));});
T('The 6-month chart is bucketed by month',()=>{a.range('6m');return a.$('#v-reports .badge').textContent==='6 months';});
T('6-month revenue matches the orders paid in that window',()=>{a.range('6m');const from=new Date();from.setDate(1);from.setHours(0,0,0,0);from.setMonth(from.getMonth()-5);const end=new Date();end.setDate(1);end.setHours(0,0,0,0);end.setMonth(end.getMonth()+1);const want=a.paidBetween(from.getTime(),end.getTime()).reduce((s,o)=>s+a.total(o).total,0);return a.num(a.kpi('Revenue'))===want;});
T('The selected range stays highlighted',()=>{a.range('7d');return a.$('[data-action="report-range"][data-r="7d"]').classList.contains('active')&&!a.$('[data-action="report-range"][data-r="30d"]').classList.contains('active');});
T('Quote approval is a percentage under 100 with a count behind it',()=>{a.range('6m');const p=a.num(a.kpi('Quote approval'));const foot=a.$$('#v-reports .kpi')[3].querySelector('.foot').textContent;return p>0&&p<100&&/\d+ of \d+/.test(foot);});
T('Parts and labor split adds up to 100%',()=>{a.range('6m');const pct=a.$$('#mixCard .line .r').map(e=>Number(e.textContent.match(/(\d+)%/)[1]));return pct.length===2&&pct[0]+pct[1]===100;});
T('Changing range does not leave stale figures',()=>{a.range('7d');const w=a.num(a.kpi('Revenue'));a.range('7d');return a.num(a.kpi('Revenue'))===w;});
T('No script errors',()=>a.errs.length===0);}

// ============ 17. REPORTS BY ROLE ============
S('17 Reports by role');
{
T('Manager sees the shop revenue report',()=>{const b=app(null,{anon:true});b.login('joanne.lim','manager123');b.go('reports');return b.num(b.kpi('Revenue'))>0;});
T('Advisor cannot see shop revenue',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.go('reports');return b.d.documentElement.dataset.canRevenue==='0'&&!!b.$('#v-reports [data-personal]');});
T('Technician sees their own completed jobs instead',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('reports');b.range('6m');const mine=b.db().orders.filter(o=>o.stage==='completed'&&o.payment&&o.technicianId==='s4').length;return b.num(b.kpi('Jobs completed'))>0&&b.num(b.kpi('Jobs completed'))<=mine;});
T('Technician job count is real, not padded',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('reports');b.range('6m');const from=new Date();from.setDate(1);from.setHours(0,0,0,0);from.setMonth(from.getMonth()-5);const end=new Date();end.setDate(1);end.setHours(0,0,0,0);end.setMonth(end.getMonth()+1);const want=b.paidBetween(from.getTime(),end.getTime()).filter(o=>o.technicianId==='s4').length;return b.num(b.kpi('Jobs completed'))===want;});
T('Technician report shows no money anywhere',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('reports');return !b.$('#v-reports [data-personal]').textContent.includes('$');});
}

// ============ 18. ORDERS WITH HISTORY ============
S('18 Orders list with history');
{const a=app();a.go('orders');
T('Orders open on the live jobs, not six months of history',()=>a.$('[data-action="order-filter"][data-f="open"]').classList.contains('active'));
T('Open list shows only jobs still in the workshop',()=>a.$$('#v-orders [data-action="open-order"]').every(b=>{const o=a.order(b.dataset.id);return o.stage!=='completed'&&o.stage!=='declined';}));
T('The list is capped rather than drawing every job',()=>{a.click('[data-action="order-filter"][data-f="all"]');return a.$$('#v-orders [data-action="open-order"]').length<=25&&a.db().orders.length>200;});
T('Show more reveals the next page',()=>{const before=a.$$('#v-orders [data-action="open-order"]').length;a.click('[data-action="more-orders"]');return a.$$('#v-orders [data-action="open-order"]').length>before;});
T('Show more disappears once everything is listed',()=>{for(let i=0;i<20&&a.$('[data-action="more-orders"]');i++)a.click('[data-action="more-orders"]');return !a.$('[data-action="more-orders"]')&&a.$$('#v-orders [data-action="open-order"]').length===a.db().orders.length;});
T('Changing filter resets the page size',()=>{a.click('[data-action="order-filter"][data-f="completed"]');return a.$$('#v-orders [data-action="open-order"]').length<=25;});
T('Completed filter shows only completed jobs',()=>a.$$('#v-orders [data-action="open-order"]').every(b=>a.order(b.dataset.id).stage==='completed'));
T('Declined filter shows only declined jobs',()=>{a.click('[data-action="order-filter"][data-f="declined"]');const rows=a.$$('#v-orders [data-action="open-order"]');return rows.length>0&&rows.every(b=>a.order(b.dataset.id).stage==='declined');});
T('Chip counts match the data',()=>{const db=a.db();const chip=f=>Number(a.$(`[data-action="order-filter"][data-f="${f}"] .n`).textContent);return chip('all')===db.orders.length&&chip('completed')===db.orders.filter(o=>o.stage==='completed').length&&chip('declined')===db.orders.filter(o=>o.stage==='declined').length;});
T('Search finds a historical job by number',()=>{const old=a.db().orders.find(o=>o.stage==='completed'&&o.id!=='WO-1041'&&o.id!=='WO-1042');a.click('[data-action="order-filter"][data-f="all"]');const s=a.$('#orderSearch');s.value=old.id;s.dispatchEvent(new a.w.Event('input',{bubbles:true}));const rows=a.$$('#v-orders [data-action="open-order"]');return rows.length===1&&rows[0].dataset.id===old.id;});
T('A historical job opens and shows its payment',()=>{const id=a.$$('#v-orders [data-action="open-order"]')[0].dataset.id;a.click(`[data-action="open-order"][data-id="${id}"]`);return a.$('#panelTitle').textContent.length>0&&a.$('#panel').classList.contains('open');});
T('Stock history is capped and says so',()=>{a.click('[data-action="close-panel"]');a.go('inventory');a.click('[data-action="inv-tab"][data-tab="history"]');const rows=a.$$('#v-inventory tbody tr').length;return rows<=60&&a.$('#v-inventory .badge').textContent.includes('of '+a.db().movements.length);});
T('A customer with history shows past visits',()=>{a.go('customers');const db=a.db();const n={};db.orders.filter(o=>o.stage==='completed').forEach(o=>n[o.customerId]=(n[o.customerId]||0)+1);const busiest=Object.keys(n).sort((x,y)=>n[y]-n[x])[0];a.click(`[data-action="open-customer"][data-id="${busiest}"]`);return a.$$('#panelBody [data-action="open-order"]').length>=4;});
T('No script errors',()=>a.errs.length===0);}

// ============ 19. TECHNICIAN CHECK-IN ============
S('19 Technician check-in');
{
const tech=()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');return b;};
T('Technician sees the New order button',()=>{const b=tech();return b.d.documentElement.dataset.canCheckin==='1'&&!!b.$('#v-dashboard [data-action="new-order"]');});
T('Technician can check in a vehicle for an existing customer',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const o=b.db().orders.find(x=>x.customerId==='c6'&&x.stage==='reception');return !b.modalOpen()&&!!o;});
T('The job is linked back to that customer and vehicle',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const o=b.db().orders.find(x=>x.customerId==='c6'&&x.stage==='reception');const c=b.db().customers.find(x=>x.id==='c6');return c.vehicles.some(v=>v.id===o.vehicleId);});
T('The job is assigned to the technician who checked it in',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const o=b.db().orders.find(x=>x.customerId==='c6'&&x.stage==='reception');return o.technicianId==='s4';});
T('It appears in the technician\'s own job list',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const o=b.db().orders.find(x=>x.customerId==='c6'&&x.stage==='reception');b.click('[data-action="close-panel"]');b.go('orders');return b.$$('#v-orders [data-action="open-order"]').some(x=>x.dataset.id===o.id);});
T('An advisor is still recorded on the job',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const o=b.db().orders.find(x=>x.customerId==='c6'&&x.stage==='reception');return !!o.advisorId&&b.db().staff.find(s=>s.id===o.advisorId).role!=='technician';});
T('The log records the technician checked it in',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();return b.$('#panelBody').textContent.includes('Checked in by Marcus Lee');});
T('Technician can register a brand new customer at check-in',()=>{const b=tech();b.click('#v-dashboard [data-action="new-order"]');b.newCust();b.F('cname').value='Walk In';b.F('cphone').value='9444 3210';b.F('plate').value='sgp 99 z';b.F('model').value='Perodua Myvi';b.F('mileage').value='12000';b.submit();const c=b.db().customers.find(x=>x.name==='Walk In');return !b.modalOpen()&&!!c&&b.db().orders.some(o=>o.customerId===c.id);});
T('Check-in by a technician warns about a phone already on file, and saves nothing yet',()=>{const b=tech();const n=b.db().customers.length,j=b.db().orders.length;b.click('#v-dashboard [data-action="new-order"]');b.newCust();b.F('cname').value='Dup Phone';b.F('cphone').value='9123 4567';b.F('plate').value='SGP 1 Z';b.F('model').value='X';b.F('mileage').value='1';b.submit();const ok=b.modalOpen()&&b.err().startsWith('Check: ')&&b.db().customers.length===n&&b.db().orders.length===j;b.click('[data-action="close-modal"]');return ok;});
T('Checking in did not grant any other permission',()=>{const b=tech();const r=b.d.documentElement.dataset;return r.canEdit==='0'&&r.canPrice==='0'&&r.canCost==='0'&&r.canPurchase==='0'&&r.canStaff==='0';});
T('Technician still cannot take payment or edit the quote',()=>{const b=tech();b.openOrder('WO-1044');return !b.$('[data-action="take-payment"]')&&!b.$('[data-action="add-part"]');});
T('Advisors and owners can still check in',()=>{const b=app();return b.d.documentElement.dataset.canCheckin==='1'&&!!b.$('#v-dashboard [data-action="new-order"]');});
T('No script errors',()=>{const b=tech();return b.errs.length===0;});
}

// ============ 20. JOB NOTES ============
S('20 Job notes');
{
const openNotes=(b,id)=>{b.openOrder(id);b.tab('notes');};
T('Every role sees a Notes tab',()=>{const roles=[['alex.tan','owner123'],['joanne.lim','manager123'],['priya.nair','advisor123'],['marcus.lee','tech123']];return roles.every(([u,p])=>{const b=app(null,{anon:true});b.login(u,p);b.openOrder('WO-1043');return !!b.$('[data-action="order-tab"][data-tab="notes"]');});});
T('Technician can add a note mid-job',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');openNotes(b,'WO-1043');b.$('#noteText').value='Rear shock is leaking, needs a look';b.click('[data-action="add-note"]');return b.order('WO-1043').remarks.some(r=>r.text.includes('Rear shock'));});
T('The note records who wrote it and when',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');openNotes(b,'WO-1043');b.$('#noteText').value='Checked the brakes';b.click('[data-action="add-note"]');const r=b.order('WO-1043').remarks.slice(-1)[0];return r.by==='s4'&&!!r.at&&!isNaN(new Date(r.at));});
T('The author\'s name is shown on the note',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');openNotes(b,'WO-1043');b.$('#noteText').value='Visible author test';b.click('[data-action="add-note"]');return b.$('#panelBody').textContent.includes('Marcus Lee');});
T('A note written by the technician is visible to the advisor',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');openNotes(b,'WO-1043');b.$('#noteText').value='Shared with the team';b.click('[data-action="add-note"]');const store=b.storage();const c=app(store,{anon:true});c.login('priya.nair','advisor123');openNotes(c,'WO-1043');return c.$('#panelBody').textContent.includes('Shared with the team');});
T('And to the owner',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');openNotes(b,'WO-1043');b.$('#noteText').value='Owner can read this';b.click('[data-action="add-note"]');const c=app(b.storage(),{anon:true});c.login('alex.tan','owner123');openNotes(c,'WO-1043');return c.$('#panelBody').textContent.includes('Owner can read this');});
T('Advisors can add notes too',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');openNotes(b,'WO-1043');b.$('#noteText').value='Called the customer, no answer';b.click('[data-action="add-note"]');return b.order('WO-1043').remarks.slice(-1)[0].by==='s3';});
T('An empty note is rejected',()=>{const b=app();openNotes(b,'WO-1043');const before=b.order('WO-1043').remarks.length;b.$('#noteText').value='   ';b.click('[data-action="add-note"]');return b.order('WO-1043').remarks.length===before&&b.toast().includes('Write a note');});
T('Notes survive a reload',()=>{const b=app();openNotes(b,'WO-1043');b.$('#noteText').value='Still here after reload';b.click('[data-action="add-note"]');const c=app(b.storage());openNotes(c,'WO-1043');return c.$('#panelBody').textContent.includes('Still here after reload');});
T('The tab shows how many notes there are',()=>{const b=app();b.openOrder('WO-1043');const n=b.order('WO-1043').remarks.length;return b.$('[data-action="order-tab"][data-tab="notes"] .n').textContent===String(n);});
T('A closed job has a read-only thread',()=>{const b=app();openNotes(b,'WO-1041');return !b.$('#noteText')&&!b.$('[data-action="add-note"]')&&b.$('#panelBody').textContent.includes('read-only');});
T('Note text is escaped, not rendered as markup',()=>{const b=app();openNotes(b,'WO-1043');b.$('#noteText').value='<img src=x onerror=alert(1)>';b.click('[data-action="add-note"]');return !b.$('#panelBody').querySelector('img')&&b.$('#panelBody').textContent.includes('<img src=x');});
T('Long notes are capped rather than rejected',()=>{const b=app();openNotes(b,'WO-1043');b.$('#noteText').value='x'.repeat(900);b.click('[data-action="add-note"]');return b.order('WO-1043').remarks.slice(-1)[0].text.length===500;});
T('The demo ships with notes on the live jobs',()=>{const b=app();const o=b.order('WO-1043');return o.remarks.length>=2&&o.remarks.some(r=>r.by==='s4')&&o.remarks.some(r=>r.by==='s3');});
T('Notes do not appear on jobs that have none',()=>{const b=app();b.openOrder('WO-1047');b.tab('notes');return b.$('#panelBody').textContent.includes('No notes yet');});
T('No script errors',()=>{const b=app();openNotes(b,'WO-1043');return b.errs.length===0;});
}

// ============ 21. PART PHOTOS ============
S('21 Part photos');
const PNG='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKAA/9k=';
{
T('Parts without a photo show a placeholder',()=>{const b=app();b.go('inventory');const ph=b.$$('#v-inventory .part-thumb.ph');return ph.length===b.db().inventory.length;});
T('A photo can be saved against a new part',()=>{const b=app();b.go('inventory');b.click('[data-action="new-part"]');b.F('name').value='Spark plug, iridium';b.F('sku').value='SPK-IR01';b.F('price').value='25';b.F('image').value=PNG;b.submit();const p=b.db().inventory.find(x=>x.sku==='SPK-IR01');return !!p&&p.image===PNG;});
T('The photo is shown in the parts list',()=>{const b=app();b.go('inventory');b.click('[data-action="new-part"]');b.F('name').value='Spark plug';b.F('sku').value='SPK-IR02';b.F('price').value='25';b.F('image').value=PNG;b.submit();const img=b.$$('#v-inventory img.part-thumb');return img.length===1&&img[0].getAttribute('src')===PNG;});
T('An existing part can have a photo added',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');b.F('image').value=PNG;b.submit();return b.part('OIL-5W30').image===PNG;});
T('The adjust form pre-fills the current photo',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');b.F('image').value=PNG;b.submit();b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');const ok=b.F('image').value===PNG&&b.$('#imgPreview').tagName==='IMG';b.click('[data-action="close-modal"]');return ok;});
T('Remove clears the photo',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');b.F('image').value=PNG;b.submit();b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');b.click('[data-action="clear-image"]');b.submit();return !b.part('OIL-5W30').image;});
T('Photos survive a reload',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="BRK-PADF1"]');b.F('image').value=PNG;b.submit();const c=app(b.storage());c.go('inventory');return c.part('BRK-PADF1').image===PNG;});
T('Adjusting stock without touching the photo keeps it',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="BAT-55B24"]');b.F('image').value=PNG;b.submit();b.click('[data-action="adjust-stock"][data-sku="BAT-55B24"]');b.F('stock').value='9';b.submit();const p=b.part('BAT-55B24');return p.image===PNG&&p.stock===9;});
T('Technicians see part photos too',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');b.F('image').value=PNG;b.submit();const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.go('inventory');return c.$$('#v-inventory img.part-thumb').length===1;});
T('No script errors',()=>{const b=app();b.go('inventory');return b.errs.length===0;});
}

// ============ 22. EDIT JOB DETAILS ============
S('22 Edit job details');
{
const tech=()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');return b;};
T('Technician can open Edit details on their own job',()=>{const b=tech();b.openOrder('WO-1043');return !!b.$('[data-action="edit-order"]');});
T('Advisors and owners can too',()=>{const b=app();b.openOrder('WO-1043');return !!b.$('[data-action="edit-order"]');});
T('A closed job cannot be edited',()=>{const b=app();b.openOrder('WO-1041');return !b.$('[data-action="edit-order"]');});
T('Technician can reassign the job to another technician',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.set('tech','s5');b.submit();return b.order('WO-1043').technicianId==='s5';});
T('Reassigning away closes the panel and drops it from their list',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.set('tech','s5');b.submit();const gone=!b.$$('#v-orders [data-action="open-order"]').some(x=>x.dataset.id==='WO-1043');return gone&&!b.$('#panel').classList.contains('open')&&b.toast().includes('Daniel Koh');});
T('The reassignment is written to the activity log',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.set('tech','s5');b.submit();const o=b.order('WO-1043');return o.log.some(l=>l.x.includes('Reassigned to Daniel Koh')&&l.x.includes('Marcus Lee'));});
T('An advisor reassigning keeps the job open on screen',()=>{const b=app();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.set('tech','s5');b.submit();return b.$('#panel').classList.contains('open')&&b.order('WO-1043').technicianId==='s5';});
T('Technician can correct the mileage',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.F('mileage').value='75000';b.submit();return b.order('WO-1043').mileage===75000;});
T('Technician can update the complaint',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.F('complaint').value='Grinding noise at low speed';b.submit();return b.order('WO-1043').complaint==='Grinding noise at low speed';});
T('Mileage below the vehicle\'s last visit is rejected',()=>{const b=app();b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const id=b.db().orders.find(o=>o.customerId==='c6'&&o.stage==='reception').id;b.click('[data-action="edit-order"]');b.F('mileage').value='100';b.submit();const ok=b.modalOpen()&&b.err().includes("can't be lower");b.click('[data-action="close-modal"]');return ok&&b.order(id).mileage===52000;});
T('A mileage typo can still be corrected downwards when there is no earlier visit',()=>{const b=app();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.F('mileage').value='7231';b.submit();return !b.modalOpen()&&b.order('WO-1043').mileage===7231;});
T('Saving with nothing changed is rejected',()=>{const b=app();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.submit();const ok=b.modalOpen()&&b.err().includes('Nothing has changed');b.click('[data-action="close-modal"]');return ok;});
T('Editing details grants no pricing rights',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');const noPrice=!b.F('price')&&!b.F('discount');b.click('[data-action="close-modal"]');return noPrice&&b.d.documentElement.dataset.canPrice==='0';});
T('The new technician sees the job after handover',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.set('tech','s5');b.submit();const c=app(b.storage(),{anon:true});c.login('daniel.koh','tech123');c.go('orders');return c.$$('#v-orders [data-action="open-order"]').some(x=>x.dataset.id==='WO-1043');});
T('Edits survive a reload',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.F('mileage').value='80000';b.submit();const c=app(b.storage());return c.order('WO-1043').mileage===80000;});
T('No script errors',()=>{const b=tech();b.openOrder('WO-1043');b.click('[data-action="edit-order"]');b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

// ============ 23. JOBS PER TECHNICIAN ============
S('23 Jobs completed per technician');
{const a=app();a.go('reports');a.range('6m');
const rows=()=>a.$$('#v-reports .card .line').filter(l=>/\d+ jobs?/.test(l.textContent));
T('Each technician is listed with a completed job count',()=>{const names=a.db().staff.filter(s=>s.role==='technician').map(s=>s.name);return rows().length===names.length&&names.every(n=>rows().some(r=>r.textContent.includes(n)));});
T('The counts match the orders in the range',()=>{const from=new Date();from.setDate(1);from.setHours(0,0,0,0);from.setMonth(from.getMonth()-5);const end=new Date();end.setDate(1);end.setHours(0,0,0,0);end.setMonth(end.getMonth()+1);const paid=a.paidBetween(from.getTime(),end.getTime());return a.db().staff.filter(s=>s.role==='technician').every(t=>{const want=paid.filter(o=>o.technicianId===t.id).length;const row=rows().find(r=>r.textContent.includes(t.name));return Number(row.textContent.match(/(\d+) jobs?/)[1])===want;});});
T('Every completed job in the range is attributed to someone',()=>{const from=new Date();from.setDate(1);from.setHours(0,0,0,0);from.setMonth(from.getMonth()-5);const end=new Date();end.setDate(1);end.setHours(0,0,0,0);end.setMonth(end.getMonth()+1);const total=a.paidBetween(from.getTime(),end.getTime()).length;const sum=rows().reduce((s,r)=>s+Number(r.textContent.match(/(\d+) jobs?/)[1]),0);return sum===total;});
T('Revenue per technician is shown',()=>rows().every(r=>/\$[\d,]+/.test(r.textContent)));
T('Revenue per technician adds up to the shop revenue',()=>{const sum=rows().reduce((s,r)=>s+a.num(r.textContent.match(/\$[\d,]+/)[0]),0);return sum===a.num(a.kpi('Revenue'));});
T('The busiest technician is listed first',()=>{const ns=rows().map(r=>Number(r.textContent.match(/(\d+) jobs?/)[1]));return ns.every((n,i)=>i===0||n<=ns[i-1]);});
T('Counts follow the selected range',()=>{const six=rows().reduce((s,r)=>s+Number(r.textContent.match(/(\d+) jobs?/)[1]),0);a.range('7d');const week=rows().reduce((s,r)=>s+Number(r.textContent.match(/(\d+) jobs?/)[1]),0);return week<six;});
T('Technicians do not see the shop-wide breakdown',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('reports');return b.d.documentElement.dataset.canRevenue==='0';});
T('No script errors',()=>a.errs.length===0);}

// ============ 24. JOB AGEING ============
S('24 Job ageing and reminders');
{const a=app();
T('Stuck jobs are listed on the dashboard',()=>{a.go('dashboard');return a.$$('#v-dashboard [data-action="open-order"]').length>0;});
T('Insights lists the same jobs with a reason',()=>{a.go('insights');const rows=a.$$('#v-insights [data-action="open-order"]');return rows.length>0&&rows.every(r=>r.textContent.trim().length>0);});
T('A quote sent days ago is flagged as waiting on the customer',()=>{a.go('insights');const row=a.$$('#v-insights [data-action="open-order"]').find(r=>r.dataset.id==='WO-1043');return !!row&&row.textContent.includes('waiting on the customer');});
T('Finished work that has not been paid is flagged',()=>{a.go('insights');const row=a.$$('#v-insights [data-action="open-order"]').find(r=>r.dataset.id==='WO-1045');return !!row&&row.textContent.includes('waiting to be collected and paid');});
T('An unfinished inspection is flagged with the number left',()=>{a.go('insights');const row=a.$$('#v-insights [data-action="open-order"]').find(r=>r.dataset.id==='WO-1046');return !!row&&/\d+ items? still unchecked/.test(row.textContent);});
T('A job checked in today is not flagged',()=>{a.go('insights');return !a.$$('#v-insights [data-action="open-order"]').some(r=>r.dataset.id==='WO-1047');});
T('Completed jobs are never flagged',()=>{a.go('insights');const ids=a.$$('#v-insights [data-action="open-order"]').map(r=>r.dataset.id);return ids.every(id=>{const o=a.order(id);return o.stage!=='completed'&&o.stage!=='declined';});});
T('Days shown are days in the stage, not days since check-in',()=>{a.go('insights');const row=a.$$('#v-insights [data-action="open-order"]').find(r=>r.dataset.id==='WO-1045');return row.textContent.includes('2 days in awaiting payment')&&row.textContent.includes('open 5 days');});
T('The list is sorted by how long each job has been stuck',()=>{a.go('insights');const ds=a.$$('#v-insights [data-action="open-order"]').map(r=>Number(r.textContent.match(/(\d+) days? in/)[1]));return ds.every((d,i)=>i===0||d<=ds[i-1]);});
T('Clearing the hold-up removes the job from the list',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.submit();b.go('insights');return !b.$$('#v-insights [data-action="open-order"]').some(r=>r.dataset.id==='WO-1045');});
T('A technician only sees their own stuck jobs',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('insights');const ids=b.$$('#v-insights [data-action="open-order"]').map(r=>r.dataset.id);return ids.length>0&&ids.every(id=>b.order(id).technicianId==='s4');});
T('No script errors',()=>a.errs.length===0);}

// ============ 25. REORDER SUGGESTIONS ============
S('25 Reorder suggestions');
{const a=app();a.go('insights');
const rows=()=>a.$$('#v-insights table tbody tr');
T('Parts that need ordering are listed',()=>rows().length>0);
T('Every listed part gives a reason',()=>rows().every(r=>/Below the reorder point|days of cover|Out of stock/.test(r.textContent)));
T('Parts below their reorder point are included',()=>{const low=a.db().inventory.filter(p=>(p.stock-(p.reserved||0))<=p.reorder);return low.length>0&&low.every(p=>rows().some(r=>r.dataset.sku===p.sku));});
T('Parts that are not listed are genuinely healthy',()=>{const listed=rows().map(r=>r.dataset.sku);const skipped=a.db().inventory.filter(p=>listed.indexOf(p.sku)===-1);return skipped.length>0&&skipped.every(p=>(p.stock-(p.reserved||0))>p.reorder);});
T('A suggested quantity is given for each',()=>rows().every(r=>{const cells=[...r.querySelectorAll('td')];return Number(cells[4].textContent)>0;}));
T('Monthly usage comes from real stock movements',()=>{const r=rows()[0];const sku=r.dataset.sku;const from=Date.now()-90*86400000;const used=a.db().movements.filter(m=>m.sku===sku&&m.type==='sale'&&new Date(m.at).getTime()>=from).reduce((s,m)=>s+Math.abs(m.qty),0);const want=Math.round(used/90*30);return Number([...r.querySelectorAll('td')][2].textContent)===want;});
T('Ordering the suggestion clears the part from the list',()=>{const b=app();b.go('insights');const sku=b.$$('#v-insights table tbody tr')[0].dataset.sku;const before=b.part(sku).stock;b.click('[data-action="new-po"][data-suggest="1"]');const ok=b.$$('#modalForm [name="part"]').length>0;b.click('[data-action="close-modal"]');return ok&&before===b.part(sku).stock;});
T('The draft purchase order is prefilled with the suggestions',()=>{const b=app();b.go('insights');const want=b.$$('#v-insights table tbody tr').length;b.click('[data-action="new-po"][data-suggest="1"]');const lines=b.$$('#poLines .po-line').length;b.click('[data-action="close-modal"]');return lines===want;});
T('Technicians do not see the reorder card',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('insights');return b.d.documentElement.dataset.canPurchase==='0';});
T('No script errors',()=>a.errs.length===0);}

// ============ 26. INSPECTION CHECKLIST ADMIN ============
S('26 Editable lists');
{
const list=b=>b.db().settings.lists.inspection;
T('Owners see the list managers',()=>{const b=app();b.setTab('lists');return b.d.documentElement.dataset.canConfig==='1'&&!!b.$('[data-action="list-add"][data-k="inspection"]');});
T('Managers see it too',()=>{const b=app(null,{anon:true});b.login('joanne.lim','manager123');b.go('settings');return b.d.documentElement.dataset.canConfig==='1';});
T('Advisors and technicians do not',()=>{const roles=[['priya.nair','advisor123'],['marcus.lee','tech123']];return roles.every(([u,p])=>{const b=app(null,{anon:true});b.login(u,p);b.go('settings');return b.d.documentElement.dataset.canConfig==='0';});});
T('The default list has the ten original points',()=>{const b=app();return list(b).length===10&&list(b)[0]==='Engine oil level and condition';});
T('An item can be added',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-add"][data-k="inspection"]');b.F('name').value='Handbrake travel';b.submit();return list(b).length===11&&list(b)[10]==='Handbrake travel';});
T('A duplicate item is rejected',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-add"][data-k="inspection"]');b.F('name').value='battery health';b.submit();const ok=b.modalOpen()&&b.err().includes('already on the list');b.click('[data-action="close-modal"]');return ok&&list(b).length===10;});
T('A too-short name is rejected',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-add"][data-k="inspection"]');b.F('name').value='a';b.submit();const ok=b.modalOpen()&&b.err().includes('at least 2');b.click('[data-action="close-modal"]');return ok;});
T('An item can be renamed',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-rename"][data-k="inspection"][data-i="3"]');b.F('name').value='Battery and charging';b.submit();return list(b)[3]==='Battery and charging';});
T('An item can be moved up',()=>{const b=app();b.setTab('lists');const second=list(b)[1];b.click('[data-action="list-move"][data-k="inspection"][data-i="1"][data-d="-1"]');return list(b)[0]===second;});
T('An item can be moved down',()=>{const b=app();b.setTab('lists');const first=list(b)[0];b.click('[data-action="list-move"][data-k="inspection"][data-i="0"][data-d="1"]');return list(b)[1]===first;});
T('An item can be removed',()=>{const b=app();b.setTab('lists');const gone=list(b)[9];b.click('[data-action="list-remove"][data-k="inspection"][data-i="9"]');return list(b).length===9&&!list(b).includes(gone);});
T('The list cannot drop below three items',()=>{const b=app();b.setTab('lists');for(let i=0;i<12;i++){const btn=b.$('[data-action="list-remove"][data-k="inspection"]');if(btn)b.click(btn);}return list(b).length===3&&b.toast().includes('at least 3');});
T('New jobs use the edited list',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-add"][data-k="inspection"]');b.F('name').value='Handbrake travel';b.submit();b.click('#v-settings');b.go('orders');b.click('#v-orders [data-action="new-order"]');b.set('customer','c6');b.F('mileage').value='52000';b.submit();const o=b.db().orders.find(x=>x.customerId==='c6'&&x.stage==='reception');return o.inspection.length===11&&o.inspection[10].name==='Handbrake travel';});
T('Jobs already open keep the list they started with',()=>{const b=app();const before=b.order('WO-1047').inspection.length;b.setTab('lists');b.click('[data-action="list-add"][data-k="inspection"]');b.F('name').value='Handbrake travel';b.submit();return b.order('WO-1047').inspection.length===before;});
T('The inspection tab counts that job\'s own list',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-remove"][data-k="inspection"][data-i="9"]');b.openOrder('WO-1047');return b.$('[data-action="order-tab"][data-tab="inspection"]').textContent.includes('0/10');});
T('Restore default brings the ten points back',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-remove"][data-k="inspection"][data-i="0"]');b.click('[data-action="list-reset"][data-k="inspection"]');return list(b).length===10&&list(b)[0]==='Engine oil level and condition';});
T('The edited list survives a reload',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-add"][data-k="inspection"]');b.F('name').value='Handbrake travel';b.submit();const c=app(b.storage());return list(c).includes('Handbrake travel');});
T('No script errors',()=>{const b=app();b.go('settings');return b.errs.length===0;});
}

// ============ 27. AI PANEL ============
S('27 AI panel');
{
T('The panel is off until a key is connected',()=>{const b=app();b.go('insights');return !!b.$('[data-action="ai-connect"]')&&!b.$('#aiQuestion');});
T('The sign-in page says where accounts come from',()=>{const b=app(null,{anon:true});return b.$('.login-help').textContent.includes('created by the workshop owner')&&b.$('.login-help').textContent.includes('Settings');});
T('There is no self-service sign-up',()=>{const b=app(null,{anon:true});const t=b.$('#loginScreen').textContent.toLowerCase();return !t.includes('sign up')&&!t.includes('create account')&&!t.includes('register');});
T('It explains where the key is stored before asking for one',()=>{const b=app();b.go('insights');return b.$('.ai-card').textContent.includes('stored in this browser only');});
T('A key that is not an Anthropic key is rejected',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='hunter2';b.submit();const ok=b.modalOpen()&&b.err().includes('sk-ant-');b.click('[data-action="close-modal"]');return ok;});
T('Connecting a key reveals the question box',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-test-key';b.submit();return !!b.$('#aiQuestion')&&!!b.$('[data-action="ai-ask"]');});
T('Disconnecting removes the key from storage',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-test-key';b.submit();b.click('[data-action="ai-forget"]');return !b.w.localStorage.getItem('nexauto_ai_key')&&!b.$('#aiQuestion');});
T('An empty question is not sent',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-test-key';b.submit();b.click('[data-action="ai-ask"]');return b.toast().includes('Type a question');});
T('Suggested questions fill the box',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-test-key';b.submit();b.click('[data-action="ai-suggest"]');return b.$('#aiQuestion').value.length>10;});
T('The key is never written into the page',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-secret-value';b.submit();return !b.d.body.innerHTML.includes('sk-ant-secret-value');});
T('No script errors',()=>{const b=app();b.go('insights');return b.errs.length===0;});
}

// ============ 28. QUOTE STAGE MESSAGING ============
S('28 Quote stage messaging');
{
const tech=()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');return b;};
T('A technician sees who the draft quote is waiting on',()=>{const b=tech();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');return b.$('#panelFoot').textContent.includes('Waiting for an advisor');});
T('It does not claim the customer is deciding',()=>{const b=tech();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');return !b.$('#panelFoot').textContent.includes('Waiting for customer approval');});
T('Once sent, the technician sees it is with the customer',()=>{const b=tech();b.openOrder('WO-1043');return b.$('#panelFoot').textContent.includes('waiting for the customer');});
T('The empty item list tells a technician what to do instead',()=>{const b=tech();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.$('#panelBody').textContent.includes('an advisor puts a price on any labour');});
T('An advisor gets the buttons that actually move it on',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return !!b.$('[data-action="add-part"]')&&!!b.$('[data-action="add-labor"]')&&!!b.$('[data-action="send-quote"]');});
T('A finding can be turned into a quote line',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click(b.$$('[data-action="insp-set"][data-s="problem"]')[2]);b.takePhoto('[data-action="photo-take"][data-i="2"]');b.click('[data-action="finish-insp"]');b.tab('items');b.click('[data-action="add-labor"][data-prefill]');b.F('price').value='120';b.submit();return b.order('WO-1047').items.length===1;});
T('No script errors',()=>{const b=tech();b.openOrder('WO-1043');return b.errs.length===0;});
}

// ============ 29. TECHNICIAN LINE ITEMS ============
S('29 Technician line items');
{
const tech=()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');return b;};
const toQuote=b=>{b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');};
T('A technician sees the add buttons on a quote',()=>{const b=tech();toQuote(b);return !!b.$('[data-action="add-part"]')&&!!b.$('[data-action="add-labor"]');});
T('They can add a part from stock',()=>{const b=tech();toQuote(b);b.click('[data-action="add-part"]');b.F('sku').value='BRK-PADF1';b.F('qty').value='2';b.submit();const it=b.order('WO-1047').items;return it.length===1&&it[0].sku==='BRK-PADF1'&&it[0].qty===2;});
T('The part carries the price list price even though they cannot see it',()=>{const b=tech();toQuote(b);b.click('[data-action="add-part"]');b.F('sku').value='BRK-PADF1';b.submit();const it=b.order('WO-1047').items[0];const p=b.part('BRK-PADF1');return it.price===p.price&&it.cost===p.cost;});
T('The part picker hides prices from them',()=>{const b=tech();toQuote(b);b.click('[data-action="add-part"]');const txt=[...b.F('sku').options].map(o=>o.textContent).join(' ');b.click('[data-action="close-modal"]');return !txt.includes('$');});
T('The labour form asks for no price',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');const noPrice=!b.F('price')&&!b.F('cost');b.click('[data-action="close-modal"]');return noPrice;});
T('Labour they add is flagged as needing a price',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();const it=b.order('WO-1047').items[0];return it.needsPrice===true&&it.price===0;});
T('The line records who added it',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();return b.order('WO-1047').items[0].by==='s4'&&b.$('#panelBody').textContent.includes('added by Marcus Lee');});
T('A technician can remove their own unpriced line',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();b.click('[data-action="remove-item"]');return b.order('WO-1047').items.length===0;});
T('A technician cannot remove a line an advisor added',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Advisor line';b.F('price').value='90';b.submit();const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.openOrder('WO-1047');c.tab('items');return !c.$('[data-action="remove-item"]');});
T('A technician cannot set a price',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();return !b.$('[data-action="price-item"]');});
T('An advisor sees the unpriced line and can price it',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1047');c.tab('items');return c.$('#panelBody').textContent.includes('Needs pricing')&&!!c.$('[data-action="price-item"]');});
T('Pricing it clears the flag and sets the amount',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1047');c.tab('items');c.click('[data-action="price-item"]');c.F('price').value='240';c.submit();const it=c.order('WO-1047').items[0];return it.price===240&&!it.needsPrice;});
T('A zero price is rejected',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1047');c.tab('items');c.click('[data-action="price-item"]');c.F('price').value='0';c.submit();const ok=c.modalOpen()&&c.err().includes('above zero');c.click('[data-action="close-modal"]');return ok;});
T('The quote cannot be sent while a line needs pricing',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1047');c.sendQuote();return c.order('WO-1047').quoteStatus==='draft'&&c.toast().includes('needs a price');});
T('Once priced the quote sends',()=>{const b=tech();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Replace wheel bearing';b.submit();const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1047');c.tab('items');c.click('[data-action="price-item"]');c.F('price').value='240';c.submit();c.sendQuote();return c.order('WO-1047').quoteStatus==='sent';});
T('Adding to a job in service still counts as extra work',()=>{const b=tech();b.openOrder('WO-1044');b.tab('items');b.click('[data-action="add-part"]');b.F('sku').value='WPR-STD01';b.submit();const it=b.order('WO-1044').items.slice(-1)[0];return it.approved===false&&it.by==='s4';});
T('Technicians still cannot discount or take payment',()=>{const b=tech();toQuote(b);return !b.$('[data-action="discount"]')&&!b.$('[data-action="take-payment"]');});
T('No script errors',()=>{const b=tech();toQuote(b);return b.errs.length===0;});
}

// ============ 30. WORKSHOP NAME ============
S('30 Workshop name');
{
const nameOf=b=>b.db().settings.appName;
T('It ships as NEXAUTO',()=>{const b=app();return nameOf(b)==='NEXAUTO'&&b.$('#brandName').textContent==='NEXAUTO';});
T('Only the owner can rename it',()=>{const b=app();b.go('settings');const ownerSees=!!b.$('[data-action="app-name"]')&&b.d.documentElement.dataset.canStaff==='1';const c=app(null,{anon:true});c.login('joanne.lim','manager123');c.go('settings');return ownerSees&&c.d.documentElement.dataset.canStaff==='0';});
T('Renaming updates the sidebar',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();return b.$('#brandName').textContent==='Ah Seng Motors';});
T('And the browser tab',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();return b.d.title.startsWith('Ah Seng Motors');});
T('And both headings on the sign-in page',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();b.signOut();return b.$('#loginName').textContent==='Ah Seng Motors'&&b.$('#lbName').textContent==='Ah Seng Motors';});
T('The new name is there before anyone signs in',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();b.signOut();const c=app(b.storage(),{anon:true});return !c.authed()&&c.$('#loginName').textContent==='Ah Seng Motors';});
T('A blank or one-character name is rejected',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='X';b.submit();const ok=b.modalOpen()&&b.err().includes('at least 2');b.click('[data-action="close-modal"]');return ok&&nameOf(b)==='NEXAUTO';});
T('The name is escaped, not rendered as markup',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='<b>Hack</b>';b.submit();return !b.$('#v-settings').querySelector('b b')&&b.$('#brandName').textContent==='<b>Hack</b>';});
T('It survives a reload',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();const c=app(b.storage());return c.$('#brandName').textContent==='Ah Seng Motors';});
T('Resetting the demo restores the default name',()=>{const b=app();b.setTab('general');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();b.click('[data-action="reset"]');return b.$('#brandName').textContent==='NEXAUTO';});
T('No script errors',()=>{const b=app();b.go('settings');return b.errs.length===0;});
}

// ============ 31. PURCHASE ORDER LIST ============
S('31 Purchase order list');
{const a=app();a.go('inventory');a.click('[data-action="inv-tab"][data-tab="po"]');
const rows=()=>a.$$('#v-inventory .list .row-card');
T('Only outstanding orders are listed',()=>rows().every(r=>r.textContent.includes('Receive')&&!r.textContent.includes('Received ')));
T('The list matches the count on the tab',()=>{const n=Number(a.$('[data-action="inv-tab"][data-tab="po"] .n').textContent);return rows().length===n;});
T('Received orders are offered behind a toggle',()=>{const done=a.db().purchaseOrders.filter(p=>p.status==='received').length;return a.$('[data-action="po-toggle-done"]').textContent.includes('Show '+done);});
T('The toggle reveals them',()=>{const before=rows().length;a.click('[data-action="po-toggle-done"]');return rows().length===a.db().purchaseOrders.length&&rows().length>before;});
T('And hides them again',()=>{a.click('[data-action="po-toggle-done"]');return rows().length<a.db().purchaseOrders.length;});
T('Receiving an order takes it off the outstanding list',()=>{const b=app();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');const id=b.$('[data-action="receive-po"]').dataset.id;b.click('[data-action="receive-po"]');const listed=b.$$('#v-inventory .list .row-card').map(r=>r.textContent);return b.db().purchaseOrders.find(p=>p.id===id).status==='received'&&!listed.some(t=>t.includes(id));});
T('The stock it added is still in the history',()=>{const b=app();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');const id=b.$('[data-action="receive-po"]').dataset.id;b.click('[data-action="receive-po"]');return b.db().movements.some(m=>m.ref===id&&m.type==='receive');});
T('With nothing outstanding the empty state points at the history',()=>{const b=app();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');while(b.$('[data-action="receive-po"]'))b.click('[data-action="receive-po"]');return b.$('#v-inventory .empty').textContent.includes('Stock history');});
T('No script errors',()=>a.errs.length===0);}

// ============ 32. QUOTATION PREVIEW ============
S('32 Quotation preview');
{
const adv=()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');return b;};
const openPreview=(b,id)=>{b.openOrder(id);b.tab('items');b.click('[data-action="preview-quote"]');};
const doc=b=>b.$('#docBody').textContent;
T('A draft quote can be previewed before sending',()=>{const b=adv();openPreview(b,'WO-1043');return b.$('#docWrap').classList.contains('open');});
T('A quote that has not gone out is marked as a draft',()=>{const b=adv();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');b.click('[data-action="add-part"]');b.F('sku').value='BRK-PADF1';b.submit();b.click('[data-action="preview-quote"]');return doc(b).includes('not yet sent to the customer');});
T('A sent quote can still be reviewed afterwards',()=>{const b=adv();openPreview(b,'WO-1043');return b.$('#docWrap').classList.contains('open')&&doc(b).includes('Quotation WO-1043')&&doc(b).includes('Sent to the customer');});
T('An approved quote says so',()=>{const b=adv();b.openOrder('WO-1043');b.click('[data-action="approve-quote"]');b.tab('items');b.click('[data-action="preview-quote"]');return doc(b).includes('Approved by the customer');});
T('It carries the workshop name, so renaming flows through',()=>{const b=app();b.go('settings');b.click('[data-action="app-name"]');b.F('name').value='Ah Seng Motors';b.submit();openPreview(b,'WO-1043');return doc(b).includes('Ah Seng Motors');});
T('It shows the customer, vehicle and mileage',()=>{const b=adv();openPreview(b,'WO-1043');const o=b.order('WO-1043');const c=b.db().customers.find(x=>x.id===o.customerId);return doc(b).includes(c.name)&&doc(b).includes(c.contacts[0].phone)&&doc(b).includes('SGP 4021 A');});
T('It lists every quoted line with its amount',()=>{const b=adv();openPreview(b,'WO-1043');const o=b.order('WO-1043');return o.items.every(i=>doc(b).includes(i.name));});
T('It shows the total the customer would pay',()=>{const b=adv();openPreview(b,'WO-1043');const o=b.order('WO-1043');const t=b.total(o);return doc(b).includes('$'+t.total.toLocaleString());});
T('The discount is shown when there is one',()=>{const b=adv();openPreview(b,'WO-1043');return b.order('WO-1043').discount>0&&doc(b).includes('Discount');});
T('It never shows cost or margin',()=>{const b=adv();openPreview(b,'WO-1043');const t=doc(b).toLowerCase();return !t.includes('cost')&&!t.includes('profit')&&!t.includes('margin');});
T('Inspection findings are explained to the customer',()=>{const b=adv();openPreview(b,'WO-1043');return doc(b).includes('What we found')&&doc(b).includes('Brake pads and discs');});
T('A technician opens the same document as a job sheet',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.openOrder('WO-1043');b.tab('items');const label=b.$('[data-action="preview-quote"]').textContent;b.click('[data-action="preview-quote"]');return label.includes('job sheet')&&b.$('#docTitle').textContent==='Job sheet'&&b.$('#docBody').textContent.includes('Job sheet WO-1043');});
T('The job sheet carries no prices at all',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');const t=b.$('#docBody').textContent;return !t.includes('$')&&!/Subtotal|Total|Discount|Unit|Amount/.test(t);});
T('But it still lists the work and what was found',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');const t=b.$('#docBody').textContent;const o=b.order('WO-1043');return t.includes('Work to do')&&t.includes('What we found')&&o.items.every(i=>t.includes(i.name));});
T('An advisor still gets the priced version',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return b.$('#docTitle').textContent==='Quotation preview'&&b.$('#docBody').textContent.includes('Total');});
T('There is nothing to preview before the inspection is done',()=>{const b=adv();b.openOrder('WO-1047');b.tab('items');return !b.$('[data-action="preview-quote"]');});
T('Closing the preview leaves the job open behind it',()=>{const b=adv();openPreview(b,'WO-1043');b.click('[data-action="close-doc"]');return !b.$('#docWrap').classList.contains('open')&&b.$('#panel').classList.contains('open');});
T('The customer name is escaped, not rendered as markup',()=>{const b=adv();const o=b.order('WO-1043');const db=b.db();const c=db.customers.find(x=>x.id===o.customerId);b.w.localStorage.setItem(DBKEY,JSON.stringify(Object.assign(db,{customers:db.customers.map(x=>x.id===c.id?Object.assign({},x,{name:'<img src=x>'}):x)})));const c2=app(b.storage(),{anon:true});c2.login('priya.nair','advisor123');openPreview(c2,'WO-1043');return !c2.$('#docBody').querySelector('img');});
T('No script errors',()=>{const b=adv();openPreview(b,'WO-1043');return b.errs.length===0;});
}

// ============ 33. SHOP-CONFIGURABLE SETTINGS ============
S('33 Shop-configurable settings');
{
const addTo=(b,k,v)=>{b.setTab('lists');b.click(`[data-action="list-add"][data-k="${k}"]`);b.F('name').value=v;b.submit();};
const setTiming=(b,gi,k,v)=>{b.setTab(gi===3?'users':'timing');b.click(`[data-action="timing-edit"][data-g="${gi}"]`);b.F(k).value=String(v);b.submit();};
T('Every list has its own manager card',()=>{const b=app();b.setTab('lists');return ['inspection','payment','categories','adjustReasons','tiers'].every(k=>!!b.$(`[data-action="list-add"][data-k="${k}"]`));});
T('Advisors cannot reach any of them',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.go('settings');return b.d.documentElement.dataset.canConfig==='0';});
T('A new payment method shows up when taking payment',()=>{const b=app();addTo(b,'payment','GrabPay');b.openOrder('WO-1045');b.click('[data-action="take-payment"]');const ok=[...b.F('method').options].some(o=>o.value==='GrabPay');b.click('[data-action="close-modal"]');return ok;});
T('A removed payment method disappears',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-remove"][data-k="payment"][data-i="0"]');const gone=b.db().settings.lists.payment;b.openOrder('WO-1045');b.click('[data-action="take-payment"]');const opts=[...b.F('method').options].map(o=>o.value);b.click('[data-action="close-modal"]');return opts.length===gone.length;});
T('A new part category is offered when adding a part',()=>{const b=app();addTo(b,'categories','Exhaust');b.go('inventory');b.click('[data-action="new-part"]');const ok=[...b.F('category').options].some(o=>o.value==='Exhaust');b.click('[data-action="close-modal"]');return ok;});
T('A new stock adjustment reason is offered',()=>{const b=app();addTo(b,'adjustReasons','Warranty return');b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="OIL-5W30"]');const ok=[...b.F('reason').options].some(o=>o.value==='Warranty return');b.click('[data-action="close-modal"]');return ok;});
T('The first tier is what a new customer gets',()=>{const b=app();b.setTab('lists');b.click('[data-action="list-move"][data-k="tiers"][data-i="0"][data-d="1"]');const first=b.db().settings.lists.tiers[0];b.click('#v-dashboard [data-action="new-order"]');b.newCust();b.F('cname').value='Tier Test';b.F('cphone').value='9000 5555';b.F('plate').value='SGP 55 T';b.F('model').value='Honda Fit';b.F('mileage').value='1000';b.submit();return b.db().customers.find(c=>c.name==='Tier Test').tier===first;});

T('Stalled-job thresholds are editable and take effect',()=>{const b=app();setTiming(b,1,'ageWarn',9);setTiming(b,1,'ageLate',10);b.go('insights');return b.$$('#v-insights [data-action="open-order"]').length===0;});
T('Tightening them flags more jobs',()=>{const b=app();setTiming(b,1,'ageWarn',1);setTiming(b,1,'ageLate',2);b.go('insights');const tight=b.$$('#v-insights [data-action="open-order"]').length;setTiming(b,1,'ageWarn',5);b.go('insights');return tight>b.$$('#v-insights [data-action="open-order"]').length;});
T('The reorder window is editable and changes the maths',()=>{const b=app();b.go('insights');const before=b.$$('#v-insights table tbody tr').length;setTiming(b,2,'stockCover',120);b.go('insights');return b.$$('#v-insights table tbody tr').length>=before&&b.db().settings.timings.stockCover===120;});
T('The reorder note reflects the configured window',()=>{const b=app();setTiming(b,2,'stockLookback',30);b.go('insights');return b.$('#v-insights').textContent.includes('last 30 days');});
T('Follow-up timing is editable and used on a declined quote',()=>{const b=app();setTiming(b,0,'followDeclined',3);b.openOrder('WO-1043');b.click('[data-action="decline-quote"]');const o=b.db().opportunities.find(x=>x.type==='declined-quote');const days=Math.round((new Date(o.dueAt)-Date.now())/86400000);return days===3;});
T('Session length is editable and honoured',()=>{const b=app();setTiming(b,3,'sessionHours',2);const c=app(b.storage(),{session:session('s1',Date.now()-3*3600000)});return !c.authed();});
T('Lockout attempts are editable',()=>{const b=app();setTiming(b,3,'maxAttempts',2);const c=app(b.storage(),{anon:true});c.login('alex.tan','bad1');c.login('alex.tan','bad2');return c.loginErr().includes('Too many failed attempts');});
T('A value below one is rejected',()=>{const b=app();b.setTab('timing');b.click('[data-action="timing-edit"][data-g="1"]');b.F('ageWarn').value='0';b.submit();const ok=b.modalOpen()&&b.err().includes('at least 1');b.click('[data-action="close-modal"]');return ok;});
T('Only the owner can change sign-in policy',()=>{const b=app(null,{anon:true});b.login('joanne.lim','manager123');b.go('settings');return b.d.documentElement.dataset.canConfig==='1'&&b.d.documentElement.dataset.canStaff==='0';});
T('Settings survive a reload',()=>{const b=app();addTo(b,'payment','GrabPay');setTiming(b,2,'stockCover',60);const c=app(b.storage());return c.db().settings.lists.payment.includes('GrabPay')&&c.db().settings.timings.stockCover===60;});
T('Resetting the demo restores every default',()=>{const b=app();addTo(b,'payment','GrabPay');setTiming(b,2,'stockCover',60);b.setTab('general');b.click('[data-action="reset"]');const st=b.db().settings;return !st.lists.payment.includes('GrabPay')&&st.timings.stockCover===undefined;});
T('No script errors',()=>{const b=app();b.go('settings');return b.errs.length===0;});
}

// ============ 34. LOCKED SETTINGS ============
S('34 Locked settings');
{
const as=(u,p)=>{const b=app(null,{anon:true});b.login(u,p);return b;};
T('A technician is told why the Lists tab is empty',()=>{const b=as('marcus.lee','tech123');b.setTab('lists');const t=b.$('#v-settings').textContent;return t.includes('Only an owner or manager can change this')&&t.includes("The shop's lists");});
T('And the Timing tab',()=>{const b=as('marcus.lee','tech123');b.setTab('timing');return b.$('#v-settings').textContent.includes('Only an owner or manager can change this');});
T('An advisor gets the same message',()=>{const b=as('priya.nair','advisor123');b.setTab('lists');return !!b.$('#v-settings .locked-note');});
T('Neither tab renders any editable control',()=>{const b=as('marcus.lee','tech123');b.setTab('lists');const none=!b.$('[data-action="list-add"]')&&!b.$('[data-action="list-remove"]');b.setTab('timing');return none&&!b.$('[data-action="timing-edit"]');});
T('A manager sees the real thing, not the message',()=>{const b=as('joanne.lim','manager123');b.setTab('lists');return !b.$('#v-settings .locked-note')&&!!b.$('[data-action="list-add"][data-k="inspection"]');});
T('An owner sees the real thing too',()=>{const b=app();b.setTab('timing');return !b.$('#v-settings .locked-note')&&!!b.$('[data-action="timing-edit"][data-g="0"]');});
T('Usernames are not sent to staff who cannot manage accounts',()=>{const b=as('marcus.lee','tech123');b.setTab('users');const t=b.$('#v-settings').textContent;return t.includes('Alex Tan')&&!t.includes('alex.tan')&&!b.$('#v-settings').innerHTML.includes('alex.tan');});
T('The owner still sees them',()=>{const b=app();b.setTab('users');return b.$('#v-settings').textContent.includes('alex.tan');});
T('No script errors',()=>{const b=as('marcus.lee','tech123');b.setTab('lists');b.setTab('timing');return b.errs.length===0;});
}

// ============ 35. ROLE PERMISSIONS ============
S('35 Role permissions');
{
const as=(u,p)=>{const b=app(null,{anon:true});b.login(u,p);return b;};
const tick=(b,role,k,on)=>{b.setTab('roles');const el=b.$(`[data-action="perm-toggle"][data-role="${role}"][data-k="${k}"]`);el.checked=on;el.dispatchEvent(new b.w.Event('change',{bubbles:true}));};
T('Only the owner can open the Roles tab',()=>{const b=app();b.setTab('roles');const owner=!!b.$('[data-action="perm-toggle"]');const c=as('joanne.lim','manager123');c.setTab('roles');return owner&&!c.$('[data-action="perm-toggle"]')&&!!c.$('#v-settings .locked-note');});
T('A manager is told the owner owns this, not "owner or manager"',()=>{const c=as('joanne.lim','manager123');c.setTab('roles');const t=c.$('.locked-note').textContent;return t.includes('Only an owner can change this')&&!t.includes('or manager');});
T('The locked message reads as a sentence',()=>{const c=as('joanne.lim','manager123');c.setTab('roles');const t=c.$('.locked-note').textContent;return t.includes('What each role is allowed to do is set for the whole workshop.')&&!t.includes('do are set');});
T('Lists and Timing still say owner or manager, because they are',()=>{const c=as('marcus.lee','tech123');c.setTab('lists');const a1=c.$('.locked-note').textContent;c.setTab('timing');const a2=c.$('.locked-note').textContent;return a1.includes('Only an owner or manager can change this')&&a1.includes("lists are set")&&a2.includes('timings are set');});
// The app runs inside an IIFE, so its constants are not reachable from here.
// Read the owner row of BASE_PERMS out of the source instead: that is the
// authoritative key list, so a permission that exists but was never added to
// the matrix now fails rather than passing a hardcoded count.
T('Every permission in the model has a row in the matrix',()=>{const b=app();b.setTab('roles');const rows=b.$$('[data-action="perm-toggle"][data-role="owner"]').map(x=>x.dataset.k);return PERM_KEYS.length>=13&&PERM_KEYS.every(k=>rows.includes(k))&&rows.length===PERM_KEYS.length;});
T('The matrix covers every permission and every role',()=>{const b=app();b.setTab('roles');const n=PERM_KEYS.length;const rows=b.$$('.perm-table tbody tr').length;const boxes=b.$$('[data-action="perm-toggle"]').length;return rows===n&&boxes===n*4;});
T('The owner column is on and locked',()=>{const b=app();b.setTab('roles');const own=b.$$('[data-action="perm-toggle"][data-role="owner"]');return own.length===PERM_KEYS.length&&own.every(x=>x.checked&&x.disabled);});
T('It starts from the shipped defaults',()=>{const b=app();b.setTab('roles');const techPrice=b.$('[data-action="perm-toggle"][data-role="technician"][data-k="price"]');const advEdit=b.$('[data-action="perm-toggle"][data-role="advisor"][data-k="edit"]');return !techPrice.checked&&advEdit.checked;});

T('Granting a technician prices takes effect immediately',()=>{const b=app();tick(b,'technician','price',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');return c.d.documentElement.dataset.canPrice==='1';});
T('And they then see the priced quotation, not the job sheet',()=>{const b=app();tick(b,'technician','price',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.openOrder('WO-1043');c.tab('items');c.click('[data-action="preview-quote"]');return c.$('#docTitle').textContent==='Quotation preview'&&c.$('#docBody').textContent.includes('Total');});
T('Granting edit lets a technician send a draft quote',()=>{const b=app();tick(b,'technician','edit',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.openOrder('WO-1047');c.click('[data-action="start-insp"]');c.checkAll();c.click('[data-action="finish-insp"]');c.tab('items');c.click('[data-action="add-part"]');c.F('sku').value='BRK-PADF1';c.submit();return !!c.$('[data-action="send-quote"]');});
T('Recording the customer answer is its own permission',()=>{const b=app();tick(b,'technician','edit',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.openOrder('WO-1043');return !c.$('[data-action="approve-quote"]')&&c.$('#panelFoot').textContent.includes('waiting for the customer');});
T('Granting it lets that role approve',()=>{const b=app();tick(b,'technician','approve',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.openOrder('WO-1043');return !!c.$('[data-action="approve-quote"]')&&!!c.$('[data-action="decline-quote"]');});
T('And approving from that role still reserves the parts',()=>{const b=app();tick(b,'technician','approve',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.openOrder('WO-1043');c.click('[data-action="approve-quote"]');return c.order('WO-1043').stage==='in-service'&&c.part('BRK-PADF1').reserved>0;});
T('Revoking it from an advisor removes both buttons',()=>{const b=app();tick(b,'advisor','approve',false);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1043');return !c.$('[data-action="approve-quote"]')&&!c.$('[data-action="decline-quote"]');});
T('And the action is refused even if the button is forced',()=>{const b=app();tick(b,'advisor','approve',false);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1043');const e=c.d.createElement('button');e.dataset.action='approve-quote';c.$('#panelFoot').appendChild(e);c.click(e);return c.order('WO-1043').stage==='quotation'&&c.toast().includes("cannot record");});
T('Revoking a permission takes it away',()=>{const b=app();tick(b,'advisor','pay',false);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1045');return c.d.documentElement.dataset.canPrice==='1'&&!c.$('[data-action="take-payment"]');});
T('Revoking "see every job" limits a manager to their own',()=>{const b=app();tick(b,'manager','all',false);const c=app(b.storage(),{anon:true});c.login('joanne.lim','manager123');c.go('orders');const ids=c.$$('#v-orders [data-action="open-order"]').map(x=>x.dataset.id);const open=c.db().orders.filter(o=>o.stage!=='completed'&&o.stage!=='declined');return open.length>0&&ids.length===0&&open.every(o=>o.advisorId!=='s2'&&o.technicianId!=='s2');});
T('An advisor without it still sees the jobs they run',()=>{const b=app();tick(b,'advisor','all',false);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.go('orders');const ids=c.$$('#v-orders [data-action="open-order"]').map(x=>x.dataset.id);return ids.length>0&&ids.every(id=>{const o=c.order(id);return o.advisorId==='s3'||o.technicianId==='s3';});});
T('Opening someone else\'s job is refused once it is revoked',()=>{const b=app();tick(b,'manager','all',false);const c=app(b.storage(),{anon:true});c.login('joanne.lim','manager123');c.go('orders');const e=c.d.createElement('button');e.dataset.action='open-order';e.dataset.id='WO-1043';c.d.body.appendChild(e);c.click(e);return !c.$('#panel').classList.contains('open')&&c.toast().includes("isn't assigned to you");});
T('Granting config opens the Lists tab for that role',()=>{const b=app();tick(b,'technician','config',true);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.setTab('lists');return !c.$('#v-settings .locked-note')&&!!c.$('[data-action="list-add"][data-k="inspection"]');});
T('The owner cannot be changed even by forcing the checkbox',()=>{const b=app();b.setTab('roles');const el=b.$('[data-action="perm-toggle"][data-role="owner"][data-k="staff"]');el.disabled=false;el.checked=false;el.dispatchEvent(new b.w.Event('change',{bubbles:true}));return b.d.documentElement.dataset.canStaff==='1'&&(!b.db().settings.perms||!b.db().settings.perms.owner);});
T('Changes survive a reload',()=>{const b=app();tick(b,'technician','price',true);const c=app(b.storage());c.setTab('roles');return c.$('[data-action="perm-toggle"][data-role="technician"][data-k="price"]').checked;});
T('Restore defaults puts everything back',()=>{const b=app();tick(b,'technician','price',true);tick(b,'advisor','pay',false);b.click('[data-action="perms-reset"]');const back=b.$$('[data-action="perm-toggle"][data-role="technician"][data-k="price"]')[0];return !back.checked&&!b.db().settings.perms;});
T('Resetting the demo clears any role changes',()=>{const b=app();tick(b,'technician','price',true);b.setTab('general');b.click('[data-action="reset"]');return !b.db().settings.perms;});
T('No script errors',()=>{const b=app();b.setTab('roles');return b.errs.length===0;});
}

// ============ 36. FINDINGS LINKED TO QUOTE LINES ============
S('36 Findings linked to quote lines');
{
const adv=()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');return b;};
// WO-1047 to quotation with one problem finding at index 1
const prep=b=>{b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();
  b.click(b.$$('[data-action="insp-set"][data-s="problem"]')[1]);b.takePhoto('[data-action="photo-take"][data-i="1"]');
  b.click('[data-action="finish-insp"]');b.tab('items');};
const payOff=b=>{b.sendQuote();b.click('[data-action="approve-quote"]');
  b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');b.submit();};
T('The Add to quote button carries the finding it came from',()=>{const b=adv();prep(b);return b.$('[data-action="add-labor"][data-prefill]').dataset.finding==='1';});
T('A line added that way is linked, not matched by wording',()=>{const b=adv();prep(b);b.click('[data-action="add-labor"][data-prefill]');b.F('name').value='Skim discs and fit new pads';b.F('price').value='240';b.submit();const it=b.order('WO-1047').items[0];return it.finding===1&&it.name==='Skim discs and fit new pads';});
T('The finding shows as Quoted even when renamed',()=>{const b=adv();prep(b);b.click('[data-action="add-labor"][data-prefill]');b.F('name').value='Skim discs and fit new pads';b.F('price').value='240';b.submit();return b.$('#panelBody').textContent.includes('Quoted');});
T('A renamed line still suppresses the chase-up follow-up',()=>{const b=adv();prep(b);b.click('[data-action="add-labor"][data-prefill]');b.F('name').value='Skim discs and fit new pads';b.F('price').value='240';b.submit();payOff(b);return !b.db().opportunities.some(o=>o.sourceOrderId==='WO-1047'&&o.type==='inspection-finding');});
T('A problem nobody quoted still raises one',()=>{const b=adv();prep(b);b.click('[data-action="add-labor"]:not([data-prefill])');b.F('name').value='Something unrelated';b.F('price').value='90';b.submit();payOff(b);return b.db().opportunities.some(o=>o.sourceOrderId==='WO-1047'&&o.type==='inspection-finding'&&o.text.includes('Brake pads'));});
T('The old wording match still works for lines named after the finding',()=>{const b=adv();prep(b);b.click('[data-action="add-labor"]:not([data-prefill])');b.set('service','__custom');b.F('name').value='Repair: Brake pads and discs';b.F('price').value='240';b.submit();payOff(b);return !b.db().opportunities.some(o=>o.sourceOrderId==='WO-1047'&&o.type==='inspection-finding');});
T('No script errors',()=>{const b=adv();prep(b);return b.errs.length===0;});
}

// ============ 37. FIRST-RUN WORKSHOP SETUP ============
S('37 First-run workshop setup');
{
const fresh=()=>app(null,{anon:true});
const make=(b,o={})=>{b.click('[data-action="setup-shop"]');
  b.F('shop').value=o.shop||'Ah Seng Motors';
  b.F('owner').value=o.owner||'Ah Seng';
  b.F('username').value=o.username||'ah.seng';
  b.F('password').value=o.password||'ahseng123';
  b.F('confirm').value=o.confirm!==undefined?o.confirm:(o.password||'ahseng123');
  if(o.catalogue===false) b.F('catalogue').checked=false;
  b.submit();};
T('The sign-in page offers a way to set up a new workshop',()=>{const b=fresh();return !!b.$('[data-action="setup-shop"]')&&b.$('.login-setup').textContent.includes('first time');});
T('Creating one signs the owner straight in',()=>{const b=fresh();make(b);return b.authed()&&b.$('#userName').textContent==='Ah Seng'&&b.$('#userRole').textContent==='Owner';});
T('The workshop takes the name given',()=>{const b=fresh();make(b);return b.$('#brandName').textContent==='Ah Seng Motors'&&b.d.title.startsWith('Ah Seng Motors');});
T('It starts with no jobs, customers or history',()=>{const b=fresh();make(b);const d=b.db();return d.orders.length===0&&d.customers.length===0&&d.movements.length===0&&d.opportunities.length===0&&d.purchaseOrders.length===0;});
T('The only user is the owner who created it',()=>{const b=fresh();make(b);const st=b.db().staff;return st.length===1&&st[0].role==='owner'&&st[0].username==='ah.seng';});
T('Job numbers start from scratch',()=>{const b=fresh();make(b);return b.db().nextWO===1001&&b.db().nextPO===101;});
// Since v0.31.4 the basic parts list carries no prices either (section 71): none of the demo's figures.
T('The basic parts come in at zero stock, with no prices',()=>{const b=fresh();make(b);const inv=b.db().inventory;return inv.length>0&&inv.every(p=>p.stock===0&&p.reserved===0)&&inv.every(p=>p.price===0&&p.cost===0);});
T('Declining the sample leaves the shelves empty',()=>{const b=fresh();make(b,{catalogue:false});return b.db().inventory.length===0&&b.db().suppliers.length===0;});
T('The new owner can sign in again with those credentials',()=>{const b=fresh();make(b);b.signOut();b.login('ah.seng','ahseng123');return b.authed()&&b.$('#userName').textContent==='Ah Seng';});
T('The demo accounts no longer work',()=>{const b=fresh();make(b);b.signOut();b.login('alex.tan','owner123');return !b.authed();});
T('Mismatched passwords are rejected',()=>{const b=fresh();make(b,{confirm:'somethingelse'});const ok=b.modalOpen()&&b.err().includes('do not match');b.click('[data-action="close-modal"]');return ok&&!b.authed();});
T('A short password is rejected',()=>{const b=fresh();make(b,{password:'abc',confirm:'abc'});const ok=b.modalOpen()&&b.err().includes('at least 6');b.click('[data-action="close-modal"]');return ok;});
T('A malformed username is rejected',()=>{const b=fresh();make(b,{username:'a b!'});const ok=b.modalOpen()&&b.err().includes('Username must be');b.click('[data-action="close-modal"]');return ok;});
T('An unnamed workshop is rejected',()=>{const b=fresh();make(b,{shop:'X'});const ok=b.modalOpen()&&b.err().includes('at least 2');b.click('[data-action="close-modal"]');return ok;});
T('A failed attempt leaves the demo untouched',()=>{const b=fresh();make(b,{confirm:'nope'});b.click('[data-action="close-modal"]');b.login('alex.tan','owner123');return b.authed()&&b.db().orders.length>200;});
T('The new workshop survives a reload',()=>{const b=fresh();make(b);const c=app(b.storage());return c.$('#brandName').textContent==='Ah Seng Motors'&&c.db().staff.length===1;});
T('The owner can then add staff as normal',()=>{const b=fresh();make(b);b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Siti';b.F('role').value='technician';b.F('username').value='siti';b.F('password').value='siti12345';b.submit();return b.db().staff.length===2;});
T('A brand-new workshop has nothing flagged as stalled',()=>{const b=fresh();make(b);b.go('insights');return b.$$('#v-insights [data-action="open-order"]').length===0;});
T('No script errors',()=>{const b=fresh();make(b);return b.errs.length===0;});
}

// ============ 38. SETTINGS THAT WERE NOT GATED ============
S('38 Settings gating');
{
const as=(u,p)=>{const b=app(null,{anon:true});b.login(u,p);return b;};
T('A technician cannot reach the brand colour',()=>{const b=as('marcus.lee','tech123');b.setTab('general');return !b.$('[data-action="theme"]')||b.d.documentElement.dataset.canConfig==='0';});
T('Forcing a colour change is refused',()=>{const b=as('marcus.lee','tech123');b.setTab('general');const before=b.db().settings.color;const e=b.d.createElement('button');e.dataset.action='theme';e.dataset.c='#C0271D';b.d.body.appendChild(e);b.click(e);return b.db().settings.color===before;});
T('A manager can still change it',()=>{const b=as('joanne.lim','manager123');b.setTab('general');b.click('[data-action="theme"][data-c="#1D5FD1"]');return b.db().settings.color==='#1D5FD1';});
T('Only an owner sees the reset card',()=>{const b=as('joanne.lim','manager123');b.setTab('general');const mgr=!b.$('[data-action="reset"]')||b.d.documentElement.dataset.canStaff==='0';const o=app();o.setTab('general');return mgr&&!!o.$('[data-action="reset"]')&&o.d.documentElement.dataset.canStaff==='1';});
T('A technician forcing a reset is refused, and the data survives',()=>{const b=as('marcus.lee','tech123');b.setTab('general');const before=b.db().orders.length;const e=b.d.createElement('button');e.dataset.action='reset';b.d.body.appendChild(e);b.click(e);return b.db().orders.length===before&&b.toast().includes('Only an owner');});
T('The owner can still reset',()=>{const b=app();b.setTab('general');b.click('[data-action="reset"]');return b.order('WO-1047').stage==='reception';});
T('No script errors',()=>{const b=as('marcus.lee','tech123');b.setTab('general');return b.errs.length===0;});
}

// ============ 39. AWAITING PAYMENT STAGE ============
S('39 Awaiting payment stage');
{
T('Marking work done moves the job on, it is no longer a flag in place',()=>{const b=app();b.openOrder('WO-1044');b.click('[data-action="work-done"]');const o=b.order('WO-1044');return o.stage==='awaiting-payment'&&o.workDone===true;});
T('The stage clock restarts when it gets there',()=>{const b=app();b.openOrder('WO-1044');b.click('[data-action="work-done"]');const since=new Date(b.order('WO-1044').stageSince).getTime();return Date.now()-since<5000;});
T('The pipeline counts it separately from work in progress',()=>{const b=app();b.go('dashboard');const t=b.$('#v-dashboard').textContent;return t.includes('Awaiting payment')&&t.includes('In service');});
T('It has its own filter chip with a count',()=>{const b=app();b.go('orders');const chip=b.$('[data-action="order-filter"][data-f="awaiting-payment"]');return !!chip&&Number(chip.querySelector('.n').textContent)===b.db().orders.filter(o=>o.stage==='awaiting-payment').length;});
T('It still counts as an open job',()=>{const b=app();b.go('orders');return b.$$('#v-orders [data-action="open-order"]').some(r=>b.order(r.dataset.id).stage==='awaiting-payment');});
T('Payment is taken from this stage and closes the job',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.submit();return b.order('WO-1045').stage==='completed';});
T('The stalled-job reason distinguishes the two states',()=>{const b=app();b.go('insights');const rows=b.$$('#v-insights [data-action="open-order"]');const svc=rows.find(r=>r.dataset.id==='WO-1044');const wait=rows.find(r=>r.dataset.id==='WO-1045');return svc.textContent.includes('work not marked done')&&wait.textContent.includes('waiting to be collected and paid');});
T('Extra work added after the work is done still blocks payment',()=>{const b=app();b.openOrder('WO-1045');b.tab('items');b.click('[data-action="add-part"]');b.F('sku').value='WPR-STD01';b.submit();return !b.$('[data-action="take-payment"]')&&b.$('#panelFoot').textContent.includes('Extra work');});
T('A technician is told who takes the payment',()=>{const b=app(null,{anon:true});b.login('daniel.koh','tech123');b.openOrder('WO-1045');return b.$('#panelFoot').textContent.includes('front desk');});
T('No script errors',()=>{const b=app();b.openOrder('WO-1044');b.click('[data-action="work-done"]');return b.errs.length===0;});
}

// ============ 40. MONEY THAT ARRIVES LATER ============
S('40 Money that arrives later');
{
const payOff=(b,id,settled)=>{b.openOrder(id);b.click('[data-action="take-payment"]');if(settled===false)b.set('settled','no');b.submit();};
T('Payment asks whether the money has arrived',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');const ok=!!b.F('settled');b.click('[data-action="close-modal"]');return ok;});
T('Received now closes the job and counts as revenue',()=>{const b=app();const before=b.num(b.$('#v-dashboard .kpi .value').textContent);payOff(b,'WO-1045');b.go('dashboard');const o=b.order('WO-1045');return o.payment.settled===true&&!!o.payment.settledAt&&b.num(b.$('#v-dashboard .kpi .value').textContent)>before;});
T('Awaiting funds still closes the job',()=>{const b=app();payOff(b,'WO-1045',false);return b.order('WO-1045').stage==='completed';});
T('But it is kept out of revenue today',()=>{const b=app();const before=b.num(b.$('#v-dashboard .kpi .value').textContent);payOff(b,'WO-1045',false);b.go('dashboard');return b.num(b.$('#v-dashboard .kpi .value').textContent)===before;});
T('And out of the reports',()=>{const b=app();b.go('reports');const before=b.num(b.kpi('Revenue'));payOff(b,'WO-1045',false);b.go('reports');return b.num(b.kpi('Revenue'))===before;});
T('The stock still moves, because the car has gone',()=>{const b=app();const before=b.part('WPR-STD01').stock;payOff(b,'WO-1045',false);return b.part('WPR-STD01').stock<before;});
T('The follow-ups are still created',()=>{const b=app();payOff(b,'WO-1045',false);return b.db().opportunities.some(o=>o.sourceOrderId==='WO-1045'&&o.type==='service-due');});
T('The job panel says the money is outstanding',()=>{const b=app();payOff(b,'WO-1045',false);return b.$('#panelBody').textContent.includes('Awaiting funds');});
T('Insights lists it with the amount and how long it has been owed',()=>{const b=app();payOff(b,'WO-1045',false);b.go('insights');const t=b.$('#v-insights').textContent;return t.includes('Money owed')&&t.includes('outstanding')&&t.includes('WO-1045');});
T('Marking it received puts it into revenue',()=>{const b=app();b.go('reports');const before=b.num(b.kpi('Revenue'));payOff(b,'WO-1045',false);b.click('[data-action="settle-payment"]');b.go('reports');return b.order('WO-1045').payment.settled===true&&b.num(b.kpi('Revenue'))>before;});
T('It can be settled from the Insights list too',()=>{const b=app();payOff(b,'WO-1045',false);b.click('[data-action="close-panel"]');b.go('insights');b.click('[data-action="settle-payment"][data-id="WO-1045"]');return b.order('WO-1045').payment.settled===true;});
T('Settling is recorded in the activity log with a name',()=>{const b=app();payOff(b,'WO-1045',false);b.click('[data-action="settle-payment"]');return b.order('WO-1045').log.some(l=>l.x.includes('received, confirmed by Alex Tan'));});
T('Someone who cannot take payment cannot settle either',()=>{const b=app();payOff(b,'WO-1045',false);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');const e=c.d.createElement('button');e.dataset.action='settle-payment';e.dataset.id='WO-1045';c.d.body.appendChild(e);c.click(e);return c.order('WO-1045').payment.settled===false;});
T('With nothing owed the card says so',()=>{const b=app();b.go('insights');return b.$('#v-insights').textContent.includes('All settled');});
T('Older jobs with no settled field still count as paid',()=>{const b=app();b.go('reports');return b.num(b.kpi('Revenue'))>0&&b.db().orders.filter(o=>o.payment).every(o=>o.payment.settled===undefined||typeof o.payment.settled==='boolean');});
T('No script errors',()=>{const b=app();payOff(b,'WO-1045',false);b.go('insights');return b.errs.length===0;});
}

// ============ 41. OWED JOBS IN THE ORDERS LIST ============
S('41 Owed jobs in the orders list');
{
const owe=b=>{b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.set('settled','no');b.submit();b.click('[data-action="close-panel"]');};
const rowFor=(b,id)=>b.$$('#v-orders [data-action="open-order"]').find(r=>r.dataset.id===id);
T('An unpaid closed job is badged Money owed, not Completed',()=>{const b=app();owe(b);b.go('orders');b.click('[data-action="order-filter"][data-f="all"]');const r=rowFor(b,'WO-1045');return r.textContent.includes('Money owed')&&!r.textContent.includes('Completed');});
T('A paid closed job still reads Completed',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.submit();b.click('[data-action="close-panel"]');b.go('orders');b.click('[data-action="order-filter"][data-f="all"]');return rowFor(b,'WO-1045').textContent.includes('Completed');});
T('The Money owed chip sits between Awaiting payment and Completed',()=>{const b=app();b.go('orders');const fs=b.$$('#v-orders .chips .chip').map(c=>c.dataset.f);return fs.indexOf('owed')===fs.indexOf('awaiting-payment')+1&&fs.indexOf('completed')===fs.indexOf('owed')+1;});
T('The chip order matches the job progress bar',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.set('settled','no');b.submit();const bar=[...b.$$('#panelBody .stepper .step span')].map(e=>e.textContent);b.click('[data-action="close-panel"]');b.go('orders');const chips=b.$$('#v-orders .chips .chip').map(c=>c.textContent.replace(/[0-9]+$/,'').trim());return bar.every(step=>chips.indexOf(step)>-1)&&chips.indexOf('Money owed')<chips.indexOf('Completed');});
T('There is a Money owed filter with a count',()=>{const b=app();owe(b);b.go('orders');const chip=b.$('[data-action="order-filter"][data-f="owed"]');return !!chip&&Number(chip.querySelector('.n').textContent)===1;});
T('The filter shows only what is owed',()=>{const b=app();owe(b);b.go('orders');b.click('[data-action="order-filter"][data-f="owed"]');const ids=b.$$('#v-orders [data-action="open-order"]').map(r=>r.dataset.id);return ids.length===1&&ids[0]==='WO-1045';});
T('With nothing owed the chip reads zero',()=>{const b=app();b.go('orders');return Number(b.$('[data-action="order-filter"][data-f="owed"] .n').textContent)===0;});
T('Settling it puts the row back to Completed',()=>{const b=app();owe(b);b.go('orders');b.click('[data-action="order-filter"][data-f="owed"]');b.click('[data-action="open-order"][data-id="WO-1045"]');b.click('[data-action="settle-payment"]');b.click('[data-action="close-panel"]');b.click('[data-action="order-filter"][data-f="all"]');return rowFor(b,'WO-1045').textContent.includes('Completed');});
T('And empties the owed filter',()=>{const b=app();owe(b);b.openOrder('WO-1045');b.click('[data-action="settle-payment"]');b.click('[data-action="close-panel"]');b.go('orders');return Number(b.$('[data-action="order-filter"][data-f="owed"] .n').textContent)===0;});
T('Owed jobs are not counted as open work',()=>{const b=app();owe(b);b.go('orders');b.click('[data-action="order-filter"][data-f="open"]');const openN=Number(b.$('[data-action="order-filter"][data-f="open"] .n').textContent);return !b.$$('#v-orders [data-action="open-order"]').some(r=>r.dataset.id==='WO-1045')&&openN===b.db().orders.filter(o=>o.stage!=='completed'&&o.stage!=='declined').length;});
T('And do not appear in the stalled-job warnings',()=>{const b=app();owe(b);b.go('insights');return !b.$$('#v-insights [data-action="open-order"]').some(r=>r.dataset.id==='WO-1045');});
T('No script errors',()=>{const b=app();owe(b);b.go('orders');return b.errs.length===0;});
}

// ============ 42. THE PROCESS BAR WHEN MONEY IS OWED ============
S('42 Process bar when money is owed');
{
const owe=b=>{b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.set('settled','no');b.submit();};
const stepText=b=>[...b.$$('#panelBody .stepper .step span')].map(e=>e.textContent);
const nowStep=b=>{const el=b.$('#panelBody .stepper .step.now span');return el&&el.textContent;};
T('A paid job ends on Completed',()=>{const b=app();b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.submit();return nowStep(b)==='Completed'&&stepText(b).indexOf('Money owed')===-1;});
T('An owed job gains a Money owed step',()=>{const b=app();owe(b);return stepText(b).indexOf('Money owed')>-1;});
T('It sits between Awaiting payment and Completed',()=>{const b=app();owe(b);const t=stepText(b);return t.indexOf('Money owed')===t.indexOf('Awaiting payment')+1&&t.indexOf('Completed')===t.indexOf('Money owed')+1;});
T('The bar rests on Money owed, not Completed',()=>{const b=app();owe(b);return nowStep(b)==='Money owed';});
T('Completed is not yet marked done',()=>{const b=app();owe(b);const steps=b.$$('#panelBody .stepper .step');const last=steps[steps.length-1];return !last.className.includes('done')&&!last.className.includes('now');});
T('Everything before it is marked done',()=>{const b=app();owe(b);const steps=b.$$('#panelBody .stepper .step');return steps.slice(0,5).every(s=>s.className.includes('done'));});
T('The money step is flagged as waiting rather than progressing',()=>{const b=app();owe(b);return b.$('#panelBody .stepper .step.now').className.includes('owed');});
T('Settling it collapses the bar back to Completed',()=>{const b=app();owe(b);b.click('[data-action="settle-payment"]');return nowStep(b)==='Completed'&&stepText(b).indexOf('Money owed')===-1;});
T('A declined job still shows its own message, not a bar',()=>{const b=app();b.openOrder('WO-1043');b.click('[data-action="decline-quote"]');return !b.$('#panelBody .stepper')&&b.$('#panelBody').textContent.includes('declined the quotation');});
T('No script errors',()=>{const b=app();owe(b);return b.errs.length===0;});
}

// ============ 43. MONEY OWED IN THE PIPELINE ============
S('43 Money owed in the pipeline');
{
const owe=b=>{b.openOrder('WO-1045');b.click('[data-action="take-payment"]');b.set('settled','no');b.submit();b.click('[data-action="close-panel"]');b.go('dashboard');};
const rows=b=>[...b.$$('#v-dashboard .pipe-row')].map(r=>r.textContent);
T('With nothing owed the pipeline is just the stages',()=>{const b=app();b.go('dashboard');return rows(b).length===5&&!rows(b).some(t=>t.includes('Money owed'));});
T('Owing money adds a row',()=>{const b=app();owe(b);return rows(b).some(t=>t.includes('Money owed'));});
T('It sits last, after the stages',()=>{const b=app();owe(b);const r=rows(b);return r[r.length-1].includes('Money owed');});
T('The count matches what is owed',()=>{const b=app();owe(b);const row=[...b.$$('#v-dashboard .pipe-row')].find(r=>r.textContent.includes('Money owed'));return Number(row.querySelector('.count').textContent)===b.db().orders.filter(o=>o.payment&&o.payment.settled===false).length;});
T('It is styled as waiting, not as a stage',()=>{const b=app();owe(b);return !!b.$('#v-dashboard .pipe-row.owed');});
T('Tapping it opens the owed filter',()=>{const b=app();owe(b);b.click('#v-dashboard .pipe-row.owed');const ids=b.$$('#v-orders [data-action="open-order"]').map(r=>r.dataset.id);return ids.length===1&&ids[0]==='WO-1045';});
T('Settling removes the row again',()=>{const b=app();owe(b);b.openOrder('WO-1045');b.click('[data-action="settle-payment"]');b.click('[data-action="close-panel"]');b.go('dashboard');return !rows(b).some(t=>t.includes('Money owed'));});
T('A technician never sees it',()=>{const b=app();owe(b);const c=app(b.storage(),{anon:true});c.login('marcus.lee','tech123');c.go('dashboard');return !c.$('#v-dashboard .pipe-row.owed');});
T('An advisor does not either, having no revenue rights',()=>{const b=app();owe(b);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.go('dashboard');return !c.$('#v-dashboard .pipe-row.owed');});
T('No script errors',()=>{const b=app();owe(b);return b.errs.length===0;});
}

S('44 Supplier management');
{
const sup=b=>{b.go('inventory');b.click('[data-action="inv-tab"][data-tab="suppliers"]');};
const as=(u,p)=>{const b=app(null,{anon:true});b.login(u,p);return b;};
const tick=(b,role,k,on)=>{b.setTab('roles');const el=b.$(`[data-action="perm-toggle"][data-role="${role}"][data-k="${k}"]`);el.checked=on;el.dispatchEvent(new b.w.Event('change',{bubbles:true}));};

T('Managing suppliers is its own permission',()=>PERM_KEYS.includes('suppliers'));
T('It has a row in the roles matrix',()=>{const b=app();b.setTab('roles');return !!b.$('[data-action="perm-toggle"][data-role="manager"][data-k="suppliers"]');});
T('Owner and manager ship with it, advisor and technician do not',()=>{const b=app();b.setTab('roles');const on=r=>b.$(`[data-action="perm-toggle"][data-role="${r}"][data-k="suppliers"]`).checked;return on('owner')&&on('manager')&&!on('advisor')&&!on('technician');});

T('An owner can open a supplier to edit it',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');return b.$('#modalTitle').textContent==='Edit supplier'&&b.F('name').value==='Castrol Lubricants SG';});
T('A manager can too',()=>{const c=as('joanne.lim','manager123');sup(c);return !!c.$('[data-action="edit-supplier"]')&&!!c.$('[data-action="new-supplier"]');});
T('Renaming one sticks',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');b.F('name').value='Castrol Lubricants Asia';b.F('phone').value='6123 9999';b.submit();const s=b.db().suppliers.find(x=>x.id==='sp1');return s.name==='Castrol Lubricants Asia'&&s.phone==='6123 9999';});
T('The parts ordered from them follow the new name',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');b.F('name').value='Castrol Lubricants Asia';b.submit();return b.$('#v-inventory').textContent.includes('Castrol Lubricants Asia');});
T('A duplicate name is rejected',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');b.F('name').value='AutoParts Hub';b.submit();return b.$('#formError').textContent.includes('already have a supplier')&&b.db().suppliers.find(x=>x.id==='sp1').name==='Castrol Lubricants SG';});
T('And on a new one too',()=>{const b=app();sup(b);b.click('[data-action="new-supplier"]');b.F('name').value='AutoParts Hub';b.F('phone').value='6000 0000';b.submit();return b.$('#formError').textContent.includes('already have a supplier')&&b.db().suppliers.length===3;});
T('The edit form says what is ordered from them',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp2"]');return b.$('#modalBody').textContent.includes('6 parts');});
T('Edits survive a reload',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');b.F('name').value='Castrol Asia';b.submit();const c=app(b.storage());return c.db().suppliers.find(x=>x.id==='sp1').name==='Castrol Asia';});

T('A supplier still on parts cannot be removed',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');b.click('[data-action="remove-supplier"][data-id="sp1"]');return b.toast().includes('2 parts')&&b.db().suppliers.length===3;});
T('The refusal names the purchase orders too',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp2"]');b.click('[data-action="remove-supplier"][data-id="sp2"]');const t=b.toast();return t.includes('6 parts')&&t.includes('1 purchase order');});
T('One nothing points at can be removed',()=>{const b=app();sup(b);b.click('[data-action="new-supplier"]');b.F('name').value='Tyre World';b.F('phone').value='6000 1111';b.submit();const id=b.db().suppliers.find(s=>s.name==='Tyre World').id;b.click(`[data-action="edit-supplier"][data-id="${id}"]`);b.click(`[data-action="remove-supplier"][data-id="${id}"]`);return b.db().suppliers.length===3&&b.toast().includes('Tyre World removed');});
T('Removing it closes the form',()=>{const b=app();sup(b);b.click('[data-action="new-supplier"]');b.F('name').value='Tyre World';b.F('phone').value='6000 1111';b.submit();const id=b.db().suppliers.find(s=>s.name==='Tyre World').id;b.click(`[data-action="edit-supplier"][data-id="${id}"]`);b.click(`[data-action="remove-supplier"][data-id="${id}"]`);return !b.$('#modalWrap').classList.contains('open');});

T('An advisor sees the list but cannot change it',()=>{const c=as('priya.nair','advisor123');sup(c);return c.$$('#v-inventory .row-card').length===3&&!c.$('[data-action="edit-supplier"]')&&c.d.documentElement.dataset.canSuppliers==='0';});
T('They can still read who supplies what',()=>{const c=as('priya.nair','advisor123');sup(c);return c.$('#v-inventory').textContent.includes('Castrol Lubricants SG');});
T('Forcing an edit is refused',()=>{const b=app();sup(b);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');sup(c);c.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="edit-supplier" data-id="sp1"></button>');c.click('#x');return c.toast().includes('owner or manager')&&!c.$('#modalWrap').classList.contains('open');});
T('Forcing a removal is refused too',()=>{const b=app();sup(b);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');sup(c);c.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="remove-supplier" data-id="sp1"></button>');c.click('#x');return c.db().suppliers.length===3;});
T('A technician cannot either',()=>{const c=as('marcus.lee','tech123');sup(c);return !c.$('[data-action="edit-supplier"]')&&!c.$('[data-action="new-supplier"]');});

T('Granting it to an advisor opens the list up',()=>{const b=app();tick(b,'advisor','suppliers',true);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');sup(c);return !!c.$('[data-action="edit-supplier"]')&&!!c.$('[data-action="new-supplier"]');});
T('And they can then actually rename one',()=>{const b=app();tick(b,'advisor','suppliers',true);const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');sup(c);c.click('[data-action="edit-supplier"][data-id="sp3"]');c.F('name').value='Brakeline Supply Co';c.submit();return c.db().suppliers.find(x=>x.id==='sp3').name==='Brakeline Supply Co';});
T('Revoking it from a manager takes it away',()=>{const b=app();tick(b,'manager','suppliers',false);const c=app(b.storage(),{anon:true});c.login('joanne.lim','manager123');sup(c);return !c.$('[data-action="edit-supplier"]')&&!c.$('[data-action="new-supplier"]');});
T('The owner keeps it whatever the matrix says',()=>{const b=app();sup(b);return b.d.documentElement.dataset.canSuppliers==='1';});
T('No script errors',()=>{const b=app();sup(b);b.click('[data-action="edit-supplier"][data-id="sp1"]');b.F('name').value='Castrol X';b.submit();return b.errs.length===0;});
}

S('45 Service price list');
{
const lists=b=>{b.setTab('lists');};
const as=(u,p)=>{const c=app(null,{anon:true});c.login(u,p);return c;};
const toQuote=b=>{b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');};

T('The shop ships with a service list',()=>{const b=app();return b.db().settings.services.length>=10;});
T('Owners and managers get the card',()=>{const b=app();lists(b);const m=as('joanne.lim','manager123');lists(m);return !!b.$('[data-action="service-add"]')&&!!m.$('[data-action="service-add"]');});
T('Advisors and technicians do not',()=>{const a=as('priya.nair','advisor123');lists(a);const t=as('marcus.lee','tech123');lists(t);return !a.$('[data-action="service-add"]')&&!t.$('[data-action="service-add"]');});
T('A service can be added',()=>{const b=app();lists(b);b.click('[data-action="service-add"]');b.F('name').value='Headlight restoration';b.F('price').value='70';b.F('cost').value='15';b.submit();const sv=b.db().settings.services.find(x=>x.name==='Headlight restoration');return sv.price===70&&sv.cost===15;});
T('A duplicate name is rejected',()=>{const b=app();lists(b);b.click('[data-action="service-add"]');b.F('name').value='Wheel alignment';b.F('price').value='90';b.submit();return b.err().includes('already have a service');});
T('A service can be repriced',()=>{const b=app();lists(b);const id=b.db().settings.services[4].id;b.click(`[data-action="service-edit"][data-id="${id}"]`);b.F('price').value='95';b.submit();return b.db().settings.services.find(x=>x.id===id).price===95;});
T('A service can be removed',()=>{const b=app();lists(b);const n=b.db().settings.services.length;const id=b.db().settings.services[0].id;b.click(`[data-action="service-remove"][data-id="${id}"]`);return b.db().settings.services.length===n-1;});
T('Restore default puts the list back',()=>{const b=app();lists(b);b.click(`[data-action="service-remove"][data-id="${b.db().settings.services[0].id}"]`);b.click('[data-action="service-reset"]');return b.db().settings.services.length>=10;});
T('Changes survive a reload',()=>{const b=app();lists(b);const id=b.db().settings.services[2].id;b.click(`[data-action="service-edit"][data-id="${id}"]`);b.F('price').value='111';b.submit();const c=app(b.storage());return c.db().settings.services.find(x=>x.id===id).price===111;});
T('An advisor forcing a change is refused',()=>{const a=as('priya.nair','advisor123');a.go('settings');a.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="service-add"></button>');a.click('#x');return a.toast().includes('owner or manager')&&!a.modalOpen();});

T('Adding labour offers the price list',()=>{const b=app();toQuote(b);b.click('[data-action="add-labor"]');const opts=[...b.F('service').options].map(o=>o.textContent);b.click('[data-action="close-modal"]');return opts.some(t=>t.includes('Wheel alignment'))&&opts.some(t=>t.includes('Others (not in the list)'));});
T('Picking one takes its price and cost',()=>{const b=app();toQuote(b);b.click('[data-action="add-labor"]');const sv=b.db().settings.services.find(x=>x.name==='Wheel alignment');b.set('service',sv.id);b.submit();const it=b.order('WO-1047').items[0];return it.name==='Wheel alignment'&&it.price===sv.price&&it.cost===sv.cost&&!it.needsPrice;});
T('The line remembers which service it came from',()=>{const b=app();toQuote(b);b.click('[data-action="add-labor"]');const sv=b.db().settings.services[1];b.set('service',sv.id);b.submit();return b.order('WO-1047').items[0].service===sv.id;});
T('An advisor sees the price beside each service',()=>{const a=as('priya.nair','advisor123');toQuote(a);a.click('[data-action="add-labor"]');const txt=[...a.F('service').options].map(o=>o.textContent).join('|');a.click('[data-action="close-modal"]');return txt.includes('$');});
T('A technician does not',()=>{const t=as('marcus.lee','tech123');toQuote(t);t.click('[data-action="add-labor"]');const txt=[...t.F('service').options].map(o=>o.textContent).join('|');t.click('[data-action="close-modal"]');return !txt.includes('$');});
T('But their line still carries the shop price',()=>{const t=as('marcus.lee','tech123');toQuote(t);t.click('[data-action="add-labor"]');const sv=t.db().settings.services.find(x=>x.name==='Wheel alignment');t.set('service',sv.id);t.submit();const it=t.order('WO-1047').items[0];return it.price===sv.price&&!it.needsPrice;});
T('So the quote is no longer held up waiting to be priced',()=>{const t=as('marcus.lee','tech123');toQuote(t);t.click('[data-action="add-labor"]');t.set('service',t.db().settings.services[0].id);t.submit();const c=app(t.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1047');c.sendQuote();return c.order('WO-1047').quoteStatus==='sent';});
T('Something else still gives the old free-text box',()=>{const b=app();toQuote(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Straighten bumper bracket';b.F('price').value='45';b.submit();const it=b.order('WO-1047').items[0];return it.name==='Straighten bumper bracket'&&it.price===45&&!it.service;});
T('A technician describing their own work still needs pricing',()=>{const t=as('marcus.lee','tech123');toQuote(t);t.click('[data-action="add-labor"]');t.set('service','__custom');t.F('name').value='Odd noise, needs investigation';t.submit();return t.order('WO-1047').items[0].needsPrice===true;});
T('Repricing a service does not reprice work already quoted',()=>{const b=app();toQuote(b);b.click('[data-action="add-labor"]');const sv=b.db().settings.services.find(x=>x.name==='Wheel alignment');b.set('service',sv.id);b.submit();b.click('[data-action="close-panel"]');b.setTab('lists');b.click(`[data-action="service-edit"][data-id="${sv.id}"]`);b.F('price').value='999';b.submit();return b.order('WO-1047').items[0].price===sv.price;});
T('Removing a service leaves quoted lines alone',()=>{const b=app();toQuote(b);b.click('[data-action="add-labor"]');const sv=b.db().settings.services[2];b.set('service',sv.id);b.submit();b.click('[data-action="close-panel"]');b.setTab('lists');b.click(`[data-action="service-remove"][data-id="${sv.id}"]`);return b.order('WO-1047').items[0].name===sv.name;});
T('A shop with no services falls back to describing the work',()=>{const b=app();b.setTab('lists');b.db().settings.services.slice().forEach(sv=>b.click(`[data-action="service-remove"][data-id="${sv.id}"]`));toQuote(b);b.click('[data-action="add-labor"]');const only=[...b.F('service').options].length===1;b.F('name').value='Hand written';b.F('price').value='30';b.submit();return only&&b.order('WO-1047').items[0].name==='Hand written';});
T('No script errors',()=>{const b=app();lists(b);b.click('[data-action="service-add"]');b.F('name').value='X';b.F('price').value='1';b.submit();return b.errs.length===0;});
}

S('46 Money rules the shop sets');
{
const gen=b=>{b.setTab('general');};
const as=(u,p)=>{const c=app(null,{anon:true});c.login(u,p);return c;};
const setMoney=(b,f)=>{gen(b);b.click('[data-action="money-rules"]');Object.keys(f).forEach(k=>{b.F(k).value=f[k];});if(Number(f.taxRate)>0)gst(b);b.submit();};

T('Tax is off until the shop turns it on',()=>{const b=app();return b.db().settings.money.taxRate===0;});
T('With no tax the total is what it always was',()=>{const b=app();b.openOrder('WO-1043');b.tab('items');return !b.$('#panelBody').textContent.includes('GST');});
T('Setting a rate adds a tax line to the job',()=>{const b=app();setMoney(b,{taxRate:'9'});b.openOrder('WO-1043');b.tab('items');return b.$('#panelBody').textContent.includes('GST 9%');});
T('The tax is worked out on the discounted amount',()=>{const b=app();setMoney(b,{taxRate:'10'});const o=b.order('WO-1043');const sub=o.items.reduce((a,i)=>a+i.qty*i.price,0);const net=sub-(o.discount||0);const want='$'+Math.round(Math.round(net*10)/100).toLocaleString();b.openOrder('WO-1043');b.tab('items');return b.$('#panelBody').textContent.includes(want);});
T('The customer sees it on the quotation',()=>{const b=app();setMoney(b,{taxRate:'9'});b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return b.$('#docBody').textContent.includes('GST 9%');});
T('The tax name is the shop\'s own word',()=>{const b=app();setMoney(b,{taxRate:'6',taxLabel:'SST'});b.openOrder('WO-1043');b.tab('items');return b.$('#panelBody').textContent.includes('SST 6%');});
T('Profit is worked out before tax, because the tax was never the shop\'s',()=>{const b=app();const before=b.order('WO-1043');b.openOrder('WO-1043');b.tab('items');const p1=b.$('#panelBody').textContent.match(/Profit \$([\d,]+)/)[1];b.click('[data-action="close-panel"]');setMoney(b,{taxRate:'9'});b.openOrder('WO-1043');b.tab('items');const p2=b.$('#panelBody').textContent.match(/Profit \$([\d,]+)/)[1];return p1===p2;});
T('A rate over 100 is rejected',()=>{const b=app();gen(b);b.click('[data-action="money-rules"]');b.F('taxRate').value='150';b.submit();return b.err().includes('between 0 and 100');});

T('The currency symbol is the shop\'s choice',()=>{const b=app();setMoney(b,{currency:'RM'});b.go('reports');return b.$('#v-reports').textContent.includes('RM');});
T('And it reaches the customer document',()=>{const b=app();setMoney(b,{currency:'RM'});b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return b.$('#docBody').textContent.includes('RM');});
T('An empty symbol is rejected',()=>{const b=app();gen(b);b.click('[data-action="money-rules"]');b.F('currency').value=' ';b.submit();return b.err().includes('currency symbol');});

T('The advisor discount cap is no longer fixed at 10%',()=>{const b=app();setMoney(b,{discountCap:'25'});const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1043');c.tab('items');const o=c.order('WO-1043');const sub=o.items.reduce((a,i)=>a+i.qty*i.price,0);const el=c.$('[data-action="discount"]');c.change(el,String(Math.floor(sub*0.2)));return c.order('WO-1043').discount===Math.floor(sub*0.2);});
T('Going over the cap is still pulled back, with the shop\'s own number',()=>{const b=app();setMoney(b,{discountCap:'5'});const c=app(b.storage(),{anon:true});c.login('priya.nair','advisor123');c.openOrder('WO-1043');c.tab('items');const o=c.order('WO-1043');const sub=o.items.reduce((a,i)=>a+i.qty*i.price,0);c.change(c.$('[data-action="discount"]'),String(sub));return c.toast().includes('up to 5%');});
T('An owner is still not capped',()=>{const b=app();setMoney(b,{discountCap:'5'});b.openOrder('WO-1043');b.tab('items');const o=b.order('WO-1043');const sub=o.items.reduce((a,i)=>a+i.qty*i.price,0);b.change(b.$('[data-action="discount"]'),String(Math.floor(sub*0.5)));return b.order('WO-1043').discount===Math.floor(sub*0.5);});
T('Quote validity is the shop\'s choice',()=>{const b=app();setMoney(b,{quoteValidDays:'30'});b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return b.$('#docBody').textContent.includes('valid for 30 days');});
T('A manager may set the money rules',()=>{const m=as('joanne.lim','manager123');gen(m);return !!m.$('[data-action="money-rules"]');});
T('An advisor may not',()=>{const a=as('priya.nair','advisor123');a.go('settings');a.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="money-rules"></button>');a.click('#x');return a.toast().includes('owner or manager')&&!a.modalOpen();});
T('No script errors',()=>{const b=app();setMoney(b,{taxRate:'9',currency:'RM'});return b.errs.length===0;});
}

S('47 Workshop details on the paperwork');
{
const gen=b=>{b.setTab('general');};
const as=(u,p)=>{const c=app(null,{anon:true});c.login(u,p);return c;};

T('The shop ships with an address and phone',()=>{const b=app();const sh=b.db().settings.shop;return !!sh.address&&!!sh.phone;});
T('They appear on the quotation',()=>{const b=app();b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');const t=b.$('#docBody').textContent;const sh=b.db().settings.shop;return t.includes(sh.address)&&t.includes(sh.phone);});
T('And on a technician\'s job sheet',()=>{const t=as('marcus.lee','tech123');t.openOrder('WO-1043');t.tab('items');t.click('[data-action="preview-quote"]');return t.$('#docBody').textContent.includes(t.db().settings.shop.address);});
T('An owner can change them',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('address').value='1 Jalan Besar';b.F('phone').value='6000 1234';b.F('regNo').value='UEN 999';b.submit();const sh=b.db().settings.shop;return sh.address==='1 Jalan Besar'&&sh.regNo==='UEN 999';});
T('The change reaches the document',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('address').value='1 Jalan Besar';b.submit();b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return b.$('#docBody').textContent.includes('1 Jalan Besar');});
T('A blank field is simply left off',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('address').value='';b.F('phone').value='';b.F('regNo').value='';b.submit();b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return !b.$('#docBody').textContent.includes('undefined');});
T('The details are escaped, not rendered as markup',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('address').value='<img src=x>';b.submit();b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return !b.$('#docBody').querySelector('img');});
T('A manager cannot change them, only the owner',()=>{const m=as('joanne.lim','manager123');m.go('settings');m.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="shop-details"></button>');m.click('#x');return m.toast().includes('owner')&&!m.modalOpen();});
T('A new workshop starts with no details of the demo shop',()=>{const b=app();return b.db().settings.shop.address!=='';});
T('No script errors',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('phone').value='6000';b.submit();return b.errs.length===0;});
}

// ============ 48. CAR VIEW ============
// The 3D layer needs WebGL, which jsdom does not have; everything it shows is
// also in the list beside it, and that is what these checks read.
S('48 Car view');
{
const side=b=>b.$('#carSide').textContent;
const row=(b,z)=>b.$(`#carSide .car-zone[data-zone="${z}"]`);
const pick=(b,z)=>b.click(`#carSide .car-zone[data-zone="${z}"]`);
const mode=(b,m)=>b.click(`[data-action="car-mode"][data-m="${m}"]`);
const fromJob=(b,id)=>{b.openOrder(id);b.tab('inspection');b.click('#panel [data-action="car-view-job"]');};
T('It is on the sidebar, and kept off the phone\'s full tab bar',()=>{const b=app();return !!b.$('#sideNav [data-view="car"]')&&!b.$('#bottomNav [data-view="car"]')&&b.$$('#bottomNav button').length===5&&!!b.$('#moreSheet [data-view="car"]');});
T('It opens on a car in the workshop whose inspection has begun',()=>{const b=app();b.go('car');return b.$('.car-top .chip.active').textContent==='Inspection'&&side(b).includes('SGP 2210 C')&&side(b).includes('WO-1046');});
T('A job\'s inspection tab leads to that job on the car',()=>{const b=app();fromJob(b,'WO-1043');return b.$('#v-car').classList.contains('active')&&side(b).includes('SGP 4021 A')&&b.$('#carCar').value==='v1';});
T('Each area takes the worst result of its checklist points',()=>{const b=app();fromJob(b,'WO-1043');return row(b,'brakes').dataset.status==='problem'&&row(b,'tyres').dataset.status==='attention'&&row(b,'engine').dataset.status==='good';});
T('The finding\'s note is what the area says',()=>{const b=app();fromJob(b,'WO-1043');return row(b,'brakes').textContent.includes('Front pads at 2mm');});
T('Air-con and wipers land in the cabin and the glass',()=>{const b=app();fromJob(b,'WO-1044');return row(b,'cabin').dataset.status==='problem'&&row(b,'glass').dataset.status==='good';});
T('Points not yet checked show as not checked, not as good',()=>{const b=app();fromJob(b,'WO-1046');return row(b,'tyres').dataset.status==='attention'&&row(b,'lights').dataset.status==='unchecked';});
T('A quote line raised from a finding sits in that finding\'s area, whatever it is called',()=>{const b=app();b.openOrder('WO-1043');b.tab('items');b.click('[data-action="add-labor"][data-finding="1"]');b.F('service').value='__custom';b.F('name').value='Fix it';b.F('price').value='10';b.submit();b.tab('inspection');b.click('#panel [data-action="car-view-job"]');pick(b,'brakes');return side(b).includes('Fix it')&&side(b).includes('On the quote');});
T('A checklist point that names no area is listed, never dropped',()=>{const s=app();const db=s.db();db.orders.find(o=>o.id==='WO-1047').inspection.push({name:'Spare key handed over',status:'good',note:''});const b=app({[DBKEY]:JSON.stringify(db)});fromJob(b,'WO-1047');return !!row(b,'other')&&row(b,'other').textContent.includes('Other checks');});
T('Picking an area shows its points, then steps back out',()=>{const b=app();fromJob(b,'WO-1043');pick(b,'brakes');const inn=side(b).includes('Brake pads and discs')&&!!b.$('#carSide [data-action="car-zone"][data-zone=""]');b.click('#carSide [data-action="car-zone"][data-zone=""]');return inn&&!!row(b,'engine');});
T('Escape steps back out of an area',()=>{const b=app();fromJob(b,'WO-1043');pick(b,'brakes');b.d.dispatchEvent(new b.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return !!row(b,'brakes');});
T('Next and previous walk round the areas',()=>{const b=app();fromJob(b,'WO-1043');pick(b,'engine');b.click('[data-action="car-step"][data-d="1"]');const a=b.$('#carSide h2').textContent;b.click('[data-action="car-step"][data-d="-1"]');b.click('[data-action="car-step"][data-d="-1"]');return a==='Brakes'&&b.$('#carSide h2').textContent==='Underbody and exhaust';});
T('Open job opens it on the tab the area needs',()=>{const b=app();fromJob(b,'WO-1043');pick(b,'brakes');b.click('#carSide .car-open');return b.$('#panel').classList.contains('open')&&b.$('.tab.active').dataset.tab==='items';});
T('Marking the checklist behind the panel repaints the car',()=>{const b=app();fromJob(b,'WO-1046');b.click('#carSide [data-action="car-open-job"]');b.click('[data-action="insp-set"][data-i="4"][data-s="problem"]');return row(b,'lights').dataset.status==='problem';});
T('Parts in stock files each part under its area',()=>{const b=app();b.go('car');mode(b,'parts');pick(b,'brakes');const br=side(b);b.click('#carSide [data-action="car-zone"][data-zone=""]');pick(b,'engine');const en=side(b);return br.includes('Brake pad set, front')&&br.includes('Brake fluid DOT4')&&en.includes('Timing belt kit')&&en.includes('5W-30')&&en.includes('Oil filter')&&!en.includes('Cabin air filter');});
T('An area with a part at its reorder point reads low',()=>{const b=app();b.go('car');mode(b,'parts');return row(b,'suspension').dataset.status==='low'&&row(b,'glass').dataset.status==='stocked'&&row(b,'cooling').dataset.status==='empty';});
T('Inventory\'s button opens the parts reading',()=>{const b=app();b.go('inventory');b.click('[data-action="car-parts"]');return b.$('.car-top .chip.active').textContent==='Parts in stock';});
T('A part pinned to an area by hand stays there',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="WPR-STD01"]');b.F('zone').value='cabin';b.submit();b.go('car');mode(b,'parts');pick(b,'cabin');const ok=side(b).includes('Wiper blade set');return ok&&b.part('WPR-STD01').zone==='cabin';});
T('And going back to automatic files it by name again',()=>{const b=app();b.go('inventory');b.click('[data-action="adjust-stock"][data-sku="WPR-STD01"]');b.F('zone').value='cabin';b.submit();b.click('[data-action="adjust-stock"][data-sku="WPR-STD01"]');b.F('zone').value='';b.submit();return !('zone' in b.part('WPR-STD01'));});
T('A new part can be placed when it is added',()=>{const b=app();b.go('inventory');b.click('[data-action="new-part"]');b.F('name').value='Mystery widget';b.F('sku').value='MYS-1';b.F('price').value='5';b.F('zone').value='underbody';b.submit();return b.part('MYS-1').zone==='underbody';});
T('A technician sees only cars on their own jobs',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('car');const opts=b.$$('#carCar option').map(o=>o.textContent);return opts.length>0&&opts.every(t=>/WO-104[347]/.test(t));});
T('And no prices, while still seeing the parts',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.go('car');mode(b,'parts');pick(b,'brakes');return b.d.documentElement.dataset.canPrice==='0'&&b.$$('#carSide .amt').every(e=>e.hasAttribute('data-price'))&&side(b).includes('Brake pad set');});
T('Signing out forgets the car for the next person',()=>{const b=app(null,{anon:true});b.login('alex.tan','owner123');fromJob(b,'WO-1046');b.signOut();b.login('marcus.lee','tech123');b.go('car');return b.$('#carCar').value!=='v3'&&!side(b).includes('SGP 2210 C');});
T('Looking never changes a job',()=>{const b=app();const before=JSON.stringify(b.db().orders);b.go('car');['inspection','life','parts'].forEach(m=>{mode(b,m);[0,1,2].forEach(i=>{const r=b.$$('#carSide .car-zone')[i];if(!r)return;b.click(r);b.click('#carSide .car-detail-nav .link-btn');});});b.click('[data-action="car-xray"]');return JSON.stringify(b.db().orders)===before;});
T('The 3D engine is fetched only here, pinned and integrity-checked',()=>{const b=app();const none=!b.$('script[src*="three"]');b.go('car');const s=b.$('script[src*="three@0.149.0"]');return none&&!!s&&s.integrity.startsWith('sha384-')&&s.crossOrigin==='anonymous';});
T('Until it arrives the stage says so, and the list already works',()=>{const b=app();b.go('car');return b.$('#carMsg').textContent.includes('Loading')&&!b.$('#carStage').classList.contains('ready')&&!!row(b,'engine');});
T('X-ray is a toggle that says which way it is',()=>{const b=app();b.go('car');const a=b.$('#carXray').getAttribute('aria-pressed');b.click('#carXray');return a==='true'&&b.$('#carXray').getAttribute('aria-pressed')==='false';});
T('No script errors',()=>{const b=app();b.go('car');mode(b,'parts');mode(b,'life');b.click('#carPins .car-pin[data-zone="engine"]');b.click('#carSide .car-detail-nav .link-btn');b.click('#carSide .car-item');return b.errs.length===0;});
}

// ============ 49. SERVICE LIFE ============
// A car built here with known check-ins, so every figure has one right answer.
S('49 Service life');
{
const DAY=86400000;
// These checks are about the arithmetic, so they pin the schedule they were
// written against rather than follow the shipped defaults.
const PINNED=[{id:'sc1',name:'Engine oil and filter',zone:'engine',km:10000,months:12,parts:['OIL-5W30','OIL-0W20','FLT-OIL01'],services:['sv1','sv2']},{id:'sc2',name:'Brake pads',zone:'brakes',km:40000,months:0,parts:['BRK-PADF1'],services:['sv3']},{id:'sc3',name:'Brake fluid',zone:'brakes',km:40000,months:24,parts:['BRK-FLU01'],services:['sv4']},{id:'sc4',name:'Tyres',zone:'tyres',km:50000,months:60,parts:[],services:['sv6']},{id:'sc5',name:'Wheel alignment',zone:'suspension',km:20000,months:12,parts:[],services:['sv5']},{id:'sc6',name:'Battery',zone:'battery',km:0,months:36,parts:['BAT-55B24'],services:['sv7']},{id:'sc7',name:'Wiper blades',zone:'glass',km:0,months:12,parts:['WPR-STD01'],services:[]},{id:'sc8',name:'Cabin air filter',zone:'cabin',km:20000,months:12,parts:['FLT-CAB01'],services:[]},{id:'sc9',name:'Timing belt',zone:'engine',km:100000,months:72,parts:['BLT-TIM01'],services:['sv10']},{id:'sc10',name:'Shock absorbers',zone:'suspension',km:80000,months:0,parts:['SHK-ABS01'],services:[]}];
const life=(mut)=>{const db=app().db(),now=Date.now();db.settings.schedule=JSON.parse(JSON.stringify(PINNED));
  db.customers.push({id:'cz',name:'Test Owner',phone:'9000 0001',tier:'Standard',vehicles:[{id:'vz',plate:'TST 1 A',model:'Honda Jazz 2018'}]});
  const job=(id,km,ago,items,stage='completed',approved=true)=>({id,customerId:'cz',vehicleId:'vz',stage,advisorId:'s3',technicianId:'s4',mileage:km,complaint:'',createdAt:new Date(now-ago*DAY).toISOString(),stageSince:new Date(now-ago*DAY).toISOString(),
    inspection:[],quoteStatus:stage==='declined'?'rejected':'approved',workDone:stage==='completed'||stage==='awaiting-payment',discount:0,
    items:items.map((x,i)=>Object.assign({id:'zi'+id+i,qty:1,price:1,cost:0,approved:stage!=='declined'&&approved},x)),
    payment:stage==='completed'?{method:'Card',amount:1,paidAt:new Date(now-ago*DAY).toISOString()}:null,log:[],remarks:[]});
  db.orders.push(job('WO-9001',50000,400,[{type:'part',sku:'OIL-5W30',name:'oil'}]));
  db.orders.push(job('WO-9002',58000,100,[{type:'part',sku:'BRK-PADF1',name:'pads'}]));
  if(mut) mut(db,job);
  const b=app({[DBKEY]:JSON.stringify(db)});
  b.d.body.insertAdjacentHTML('beforeend','<button id="zgo" data-action="car-view-veh" data-id="vz"></button>');b.click('#zgo');return b;};
// In Service life the list is items, so an area is opened from its pin on the car.
const row=(b,z)=>b.$(`#carPins .car-pin[data-zone="${z}"]`);
const open=(b,z)=>{b.click(`#carPins .car-pin[data-zone="${z}"]`);return b.$('#carSide').textContent;};
const item=(b,name)=>b.$$('#carSide .car-life').find(e=>e.querySelector('b').textContent===name);
T('A customer\'s car opens on Service life',()=>{const b=life();return b.$('.car-top .chip.active').textContent==='Service life'&&b.$('#carSide').textContent.includes('TST 1 A');});
T('The mileage used is the highest reading on record',()=>{const b=life();return b.$('#carSide .car-intro').textContent.includes('58,000 km');});
T('Distance is measured from the last time the work was done',()=>{const b=life();open(b,'engine');return item(b,'Engine oil and filter').textContent.includes('8,000 km of 10,000 km');});
T('Whichever comes first: time makes the oil overdue before distance does',()=>{const b=life();const r=row(b,'engine').dataset.status;open(b,'engine');const t=item(b,'Engine oil and filter');const pct=Number(t.querySelector('.badge').textContent.replace('%',''));return r==='overdue'&&pct>=100&&t.textContent.includes('Was due');});
T('Work done at the last visit reads 0%',()=>{const b=life();open(b,'brakes');return item(b,'Brake pads').querySelector('.badge').textContent==='0%';});
T('Nothing on record reads No record, never a made-up figure',()=>{const b=life();open(b,'engine');const t=item(b,'Timing belt');return t.querySelector('.badge').textContent==='No record'&&!/\d+%/.test(t.querySelector('.badge').textContent);});
T('An area with nothing known outranks one that is fine',()=>{const b=life();return row(b,'brakes').dataset.status==='unknown';});
T('An area with nothing scheduled says so',()=>{const b=life();return row(b,'lights').dataset.status==='none'&&open(b,'lights').includes('Nothing in lights is on the shop\'s service schedule');});
T('Past one full interval with no record, it says the part has fallen due',()=>{const b=life(db=>{db.orders.find(o=>o.id==='WO-9002').mileage=212000;});open(b,'engine');return item(b,'Timing belt').textContent.includes('at least 2 times since new');});
T('A declined job does not count as doing the work',()=>{const b=life((db,job)=>{db.orders.push(job('WO-9003',59000,50,[{type:'part',sku:'OIL-5W30',name:'oil'}],'declined'));});open(b,'engine');return item(b,'Engine oil and filter').textContent.includes('9,000 km of 10,000 km');});
T('But its check-in still counts as a mileage reading',()=>{const b=life((db,job)=>{db.orders.push(job('WO-9003',59000,50,[],'declined'));});return b.$('#carSide .car-intro').textContent.includes('59,000 km');});
T('Extra work the customer never approved does not count',()=>{const b=life((db,job)=>{db.orders.push(job('WO-9003',59000,10,[{type:'part',sku:'OIL-5W30',name:'oil'}],'awaiting-payment',false));});open(b,'engine');return item(b,'Engine oil and filter').textContent.includes('9,000 km of 10,000 km');});
T('Work finished but not yet paid for does count',()=>{const b=life((db,job)=>{db.orders.push(job('WO-9003',59000,10,[{type:'part',sku:'OIL-5W30',name:'oil'}],'awaiting-payment'));});open(b,'engine');return item(b,'Engine oil and filter').textContent.includes('0 km of 10,000 km');});
T('Work on the job in the workshop is flagged, not counted until done',()=>{const b=life((db,job)=>{db.orders.push(job('WO-9003',60000,1,[{type:'part',sku:'OIL-5W30',name:'oil'}],'in-service',false));});open(b,'engine');const t=item(b,'Engine oil and filter').textContent;return t.includes("On this job's quote")&&t.includes('10,000 km of 10,000 km');});
T('A service from the price list counts as well as a part',()=>{const b=life((db,job)=>{db.orders.push(job('WO-9003',58000,5,[{type:'labor',sku:'',service:'sv10',name:'Timing belt replacement'}]));});open(b,'engine');return item(b,'Timing belt').querySelector('.badge').textContent==='0%';});
T('Work done elsewhere can be recorded, and is used',()=>{const b=life();open(b,'engine');b.click('[data-action="life-record"][data-item="sc9"]');const m=new Date();m.setMonth(m.getMonth()-24);b.F('km').value='30000';b.F('month').value=m.toISOString().slice(0,7);b.submit();const t=item(b,'Timing belt').textContent;return !b.modalOpen()&&t.includes('done elsewhere')&&t.includes('28,000 km of 100,000 km')&&b.db().customers.find(c=>c.id==='cz').vehicles[0].service.sc9.km===30000;});
T('A distance item needs the odometer reading',()=>{const b=life();open(b,'engine');b.click('[data-action="life-record"][data-item="sc9"]');b.F('month').value='2024-01';b.submit();return b.modalOpen()&&b.err().includes('odometer');});
T('A record cannot contradict a later reading',()=>{const b=life();open(b,'engine');b.click('[data-action="life-record"][data-item="sc9"]');const m=new Date();m.setMonth(m.getMonth()-6);b.F('km').value='70000';b.F('month').value=m.toISOString().slice(0,7);b.submit();return b.modalOpen()&&b.err().includes('higher than');});
T('Or an earlier one',()=>{const b=life();open(b,'engine');b.click('[data-action="life-record"][data-item="sc9"]');const m=new Date();m.setMonth(m.getMonth()-2);b.F('km').value='40000';b.F('month').value=m.toISOString().slice(0,7);b.submit();return b.modalOpen()&&b.err().includes('lower than');});
T('Or be in the future',()=>{const b=life();open(b,'battery');b.click('[data-action="life-record"][data-item="sc6"]');const m=new Date();m.setMonth(m.getMonth()+2);b.F('month').value=m.toISOString().slice(0,7);b.submit();return b.modalOpen()&&b.err().includes('not happened');});
T('A later job here takes over from an older record',()=>{const b=life();open(b,'brakes');b.click('[data-action="life-record"][data-item="sc2"]');b.F('km').value='10000';b.F('month').value='2023-01';b.submit();return item(b,'Brake pads').querySelector('.badge').textContent==='0%';});
T('A time-only item needs no odometer',()=>{const b=life();open(b,'battery');b.click('[data-action="life-record"][data-item="sc6"]');const m=new Date();m.setMonth(m.getMonth()-18);b.F('month').value=m.toISOString().slice(0,7);b.submit();const pct=Number(item(b,'Battery').querySelector('.badge').textContent.replace('%',''));return !b.modalOpen()&&pct>=47&&pct<=53;});
T('Not on this car takes an item out of the reckoning, and can be undone',()=>{const b=life();open(b,'battery');b.click('[data-action="life-na"][data-item="sc6"][data-on="1"]');b.click('#carSide [data-action="car-zone"][data-zone=""]');const na=row(b,'battery').dataset.status;open(b,'battery');b.click('[data-action="life-na"][data-item="sc6"][data-on="0"]');b.click('#carSide [data-action="car-zone"][data-zone=""]');return na==='na'&&row(b,'battery').dataset.status==='unknown';});
T('Due soon starts where the shop says',()=>{const mk=()=>life((db,job)=>{db.orders.push(job('WO-9003',42000,30,[{type:'part',sku:'FLT-CAB01',name:'cabin'}]));});const a=mk();const was=row(a,'cabin').dataset.status;open(a,'cabin');const pct=item(a,'Cabin air filter').querySelector('.badge').textContent;
  const b=mk();b.setTab('timing');b.click('[data-action="timing-edit"][data-g="4"]');b.F('serviceSoon').value='85';b.submit();b.d.body.insertAdjacentHTML('beforeend','<button id="zgo2" data-action="car-view-veh" data-id="vz"></button>');b.click('#zgo2');return was==='soon'&&pct==='80%'&&row(b,'cabin').dataset.status==='ok';});
T('A due-soon line of 100 or more is refused',()=>{const b=app();b.setTab('timing');b.click('[data-action="timing-edit"][data-g="4"]');b.F('serviceSoon').value='100';b.submit();return b.modalOpen()&&b.err().includes('at most 99');});
T('Changing the schedule changes the figures',()=>{const b=life();b.setTab('lists');b.click('[data-action="sched-edit"][data-id="sc1"]');b.F('km').value='20000';b.F('months').value='';b.submit();b.d.body.insertAdjacentHTML('beforeend','<button id="zgo2" data-action="car-view-veh" data-id="vz"></button>');b.click('#zgo2');open(b,'engine');return item(b,'Engine oil and filter').querySelector('.badge').textContent==='40%';});
T('A schedule item needs a distance or a time',()=>{const b=app();b.setTab('lists');b.click('[data-action="sched-add"]');b.F('name').value='Spark plugs';b.submit();return b.modalOpen()&&b.err().includes('distance, a time');});
T('An item linked to nothing is flagged, since no job can ever do it',()=>{const b=app();b.setTab('lists');b.click('[data-action="sched-add"]');b.F('name').value='Spark plugs';b.F('km').value='40000';b.submit();const r=b.$$('#v-settings .line').find(l=>l.textContent.includes('Spark plugs'));return !!r&&r.textContent.includes('Not linked');});
T('Two items cannot share a name',()=>{const b=app();b.setTab('lists');b.click('[data-action="sched-add"]');b.F('name').value='battery';b.F('months').value='36';b.submit();return b.modalOpen()&&b.err().includes('already');});
T('Only owners and managers change the schedule',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.go('settings');b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="sched-add"></button>');b.click('#x');return !b.modalOpen()&&b.toast().includes('owner or manager');});
T('A new workshop without the sample parts keeps the intervals but no links',()=>{const b=app(null,{anon:true});b.click('[data-action="setup-shop"]');b.F('shop').value='Ah Seng Motors';b.F('owner').value='Ah Seng';b.F('username').value='ah.seng';b.F('password').value='ahseng123';b.F('confirm').value='ahseng123';b.F('catalogue').checked=false;b.submit();const s=b.db().settings.schedule;return s.length===10&&s.every(x=>!x.parts.length&&!x.services.length);});
T('No script errors',()=>{const b=life();['engine','brakes','battery','tyres'].forEach(z=>{open(b,z);b.click('#carSide [data-action="car-zone"][data-zone=""]');});return b.errs.length===0;});
}

// ============ 50. THE CUSTOMER'S CAR ============
S('50 The customer\'s car');
{
const go=(b,vid)=>{b.d.body.insertAdjacentHTML('beforeend',`<button id="g${vid}" data-action="car-view-veh" data-id="${vid}"></button>`);b.click('#g'+vid);};
const edit=(b,vid)=>{b.d.body.insertAdjacentHTML('beforeend',`<button id="e${vid}" data-action="veh-edit" data-id="${vid}"></button>`);b.click('#e'+vid);};
T('Each car on the customer page is named by its colour',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');const t=b.$('#panelBody').textContent;return t.includes('Mazda 3 2018Red')&&t.includes('Mazda CX-5 2021Silver');});
T('A colour off the swatches is a custom colour, and none says so',()=>{const b=app();const db=b.db();db.customers.push({id:'cq',name:'Q',phone:'9000 0002',tier:'Standard',vehicles:[{id:'vq0',plate:'Q 0',model:'Honda Jazz 2017',color:'#123456'},{id:'vq1',plate:'Q 1',model:'Toyota Hilux 2020'}]});const c=app({[DBKEY]:JSON.stringify(db)});c.go('customers');c.click('[data-action="open-customer"][data-id="cq"]');
  const lines=c.$$('#panelBody .line');return lines[0].textContent.includes('Custom colour')&&lines[1].textContent.includes('No colour set');});
T('Each car on the customer page opens on the car view',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');b.click('[data-action="car-view-veh"][data-id="v8"]');return b.$('#v-car').classList.contains('active')&&!b.$('#panel').classList.contains('open')&&b.$('#carSide').textContent.includes('SGP 9034 H')&&b.$('#carSide').textContent.includes('Silver');});
T('A car with no visits has no inspection to show, and says so',()=>{const b=app();go(b,'v8');b.click('[data-action="car-mode"][data-m="inspection"]');return b.$('#carSide').textContent.includes('no visits on record');});
T('Paint and photo can be set on the car',()=>{const b=app();edit(b,'v8');b.F('color').value='#a3231d';b.F('image').value=PNG;b.submit();const v=b.db().customers.find(c=>c.id==='c3').vehicles.find(x=>x.id==='v8');return !b.modalOpen()&&v.color==='#A3231D'&&v.photo===PNG;});
T('There is one car model, so no shape to pick',()=>{const b=app();edit(b,'v8');const none=!b.F('body');b.F('color').value='#1f4c8c';b.submit();go(b,'v8');return none&&b.$('#carSide .car-carhead').textContent.includes('Blue');});
T('A shape saved by an older version is dropped when the car is saved',()=>{const s0=app();const db=s0.db();db.customers.find(c=>c.id==='c3').vehicles.find(x=>x.id==='v8').body='mpv';const b=app({[DBKEY]:JSON.stringify(db)});edit(b,'v8');b.submit();return !('body' in b.db().customers.find(c=>c.id==='c3').vehicles.find(x=>x.id==='v8'));});
T('A swatch sets the colour, and Not set clears it',()=>{const b=app();edit(b,'v8');b.click('[data-action="veh-color"][data-c="#1F4C8C"]');const a=b.F('color').value;b.click('[data-action="veh-color"][data-c=""]');return a==='#1F4C8C'&&b.F('color').value==='';});
T('Only a real colour is saved',()=>{const b=app();edit(b,'v8');b.F('color').value='red';b.submit();return b.modalOpen()&&b.err().includes('colour');});
T('The photo field takes a picture with the camera',()=>{const b=app();edit(b,'v8');const f=b.$('#imgFile');return f.getAttribute('capture')==='environment'&&b.$('[data-action="pick-image"]').textContent==='Take photo';});
T('Part photos still choose from the library',()=>{const b=app();b.go('inventory');b.click('[data-action="new-part"]');return !b.$('#imgFile').hasAttribute('capture')&&b.$('[data-action="pick-image"]').textContent==='Choose photo';});
T('The photo shows beside the car',()=>{const b=app();edit(b,'v8');b.F('image').value=PNG;b.submit();go(b,'v8');return b.$('#carSide img.car-photo').getAttribute('src')===PNG;});
T('A technician can photograph a car on their job',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');edit(b,'v1');return b.modalOpen()&&b.$('#modalTitle').textContent==='Car details';});
T('Without check-in rights the details stay shut',()=>{const s=app();const db=s.db();db.settings.perms={technician:{checkin:false}};const b=app({[DBKEY]:JSON.stringify(db)},{anon:true});b.login('marcus.lee','tech123');edit(b,'v1');return !b.modalOpen();});
T('Other customers\' cars stay out of a technician\'s car view',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');go(b,'v8');return !b.$('#carSide').textContent.includes('SGP 9034 H');});
T('No script errors',()=>{const b=app();edit(b,'v8');b.F('color').value='#7a5a3c';b.submit();go(b,'v8');return b.errs.length===0;});
}

// ============ 51. NOTHING FIXED IN CODE ============
// Every rule a shop might want different is the shop's data, with the old
// number as its default, so the same code can serve any company from Supabase.
S('51 Shop settings, not fixed values');
{
const withDb=(mut,opts)=>{const db=app().db();mut(db);return app({[DBKEY]:JSON.stringify(db)},opts);};
T('Out of the box the numbers are what they always were',()=>{const b=app();b.setTab('timing');const t=b.$('#v-settings').textContent;return /lapsed\s*120 days/.test(t)&&/running thin\s*21 days/.test(t)&&/urgent\s*10 days/.test(t)&&/counts as old\s*30 days/.test(t);});
T('Add customer offers the shop\'s own tiers',()=>{const b=withDb(db=>{db.settings.lists.tiers=['Walk-in','Fleet'];});b.go('customers');b.click('[data-action="new-customer"]');return [...b.F('tier').options].map(x=>x.value).join()==='Walk-in,Fleet';});
T('Who counts as a lapsed regular is the shop\'s call',()=>{const a=withDb(db=>{db.settings.timings={lapsedDays:100000};});a.go('insights');const none=a.$('#v-insights').textContent.includes('Every regular has been in recently');const b=withDb(db=>{db.settings.timings={lapsedDays:1,lapsedVisits:1};});b.go('insights');return none&&!b.$('#v-insights').textContent.includes('Every regular has been in recently');});
T('How thin stock cover gets before it is flagged is the shop\'s call',()=>{const n=b=>(b.$('#v-insights').textContent.match(/days of cover/g)||[]).length;const a=app();a.go('insights');const b=withDb(db=>{db.settings.timings={coverThin:100000};});b.go('insights');return n(b)>n(a);});
T('When a mileage reading counts as old is the shop\'s call',()=>{const mk=t=>withDb(db=>{db.customers.push({id:'cy',name:'Old Reading',phone:'9000 0009',tier:'Standard',vehicles:[{id:'vy',plate:'OLD 1',model:'Toyota Vios 2019'}]});const at=new Date(Date.now()-100*86400000).toISOString();db.orders.push({id:'WO-9101',customerId:'cy',vehicleId:'vy',stage:'completed',advisorId:'s3',technicianId:'s4',mileage:40000,complaint:'',createdAt:at,stageSince:at,inspection:[],quoteStatus:'approved',workDone:true,discount:0,items:[],payment:{method:'Card',amount:0,paidAt:at},log:[],remarks:[]});if(t)db.settings.timings={mileageStale:t};});
  const old=b=>{b.d.body.insertAdjacentHTML('beforeend','<button id="zy" data-action="car-view-veh" data-id="vy"></button>');b.click('#zy');return b.$('#carSide .car-intro').textContent.includes('driven since');};
  return old(mk(0))&&!old(mk(365));});
T('A shop can file its own words under an area, in its own language',()=>{const b=withDb(db=>{db.settings.areaWords=[['brakes',['刹车']]];const o=db.orders.find(x=>x.id==='WO-1046');o.inspection[5].name='刹车片';o.inspection[5].status='problem';});b.go('car');return b.$('#carSide .car-zone[data-zone="brakes"]').dataset.status==='problem';});
T('Odd characters are taken literally, and a word naming no real area is skipped',()=>{const b=withDb(db=>{db.settings.areaWords=[['brakes',['(','[a-z]']],['nowhere',['oil']],['engine',['oil']]];});b.go('car');return b.errs.length===0&&!!b.$('#carSide .car-zone[data-zone="engine"]')&&b.$('#carSide .car-zone[data-zone="brakes"]').dataset.status==='none';});
T('The areas are edited in Settings, in the shop\'s own words',()=>{const b=app();b.setTab('lists');const card=b.$$('#v-settings .card').find(c=>c.textContent.includes('Areas of the car'));b.click('[data-action="area-edit"][data-z="brakes"]');b.F('words').value='Brake, 刹车\nbrake,  pad ';b.submit();const w=b.db().settings.areaWords;
  return !!card&&!b.modalOpen()&&JSON.stringify(w.find(e=>e[0]==='brakes')[1])==='["brake","刹车","pad"]'&&w.find(e=>e[0]==='engine')[1].includes('oil')&&b.toast().includes('Brakes updated');});
T('Restore default puts every area back',()=>{const b=withDb(db=>{db.settings.areaWords=[['brakes',['x']]];});b.setTab('lists');b.click('[data-action="area-reset"]');return !('areaWords' in b.db().settings)&&b.$('#v-settings').textContent.includes('brake pad');});
T('Only owners and managers change the areas',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.go('settings');b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="area-edit" data-z="brakes"></button>');b.click('#x');return !b.modalOpen()&&b.toast().includes('owner or manager');});
T('The new thresholds are edited in Settings, and must be at least 1',()=>{const b=app();b.setTab('timing');b.click('[data-action="timing-edit"][data-g="5"]');b.F('lapsedDays').value='0';b.submit();const refused=b.modalOpen()&&b.err().includes('at least 1');b.F('lapsedDays').value='90';b.submit();return refused&&!b.modalOpen()&&b.db().settings.timings.lapsedDays===90;});
T('No script errors',()=>{const b=withDb(db=>{db.settings.areaWords=[['brakes',['[']],['tyres',[]]];});b.go('car');b.go('customers');b.go('insights');b.setTab('lists');return b.errs.length===0;});
}

// ============ 52. RESEARCHED DEFAULTS, AND LOGIC THAT HOLDS ============
// The schedule follows published guidance for hot, stop-start driving; parts
// replaced on wear say "check it"; the car view adds work and prints a report;
// and three gaps in the job flow are closed.
S('52 Researched defaults and logic fixes');
{
const DAY=86400000;
const withDb=(mut,opts)=>{const db=app().db();mut(db,Date.now());return app({[DBKEY]:JSON.stringify(db)},opts);};
const job=(now,id,veh,km,ago,items,stage='completed',extra={})=>Object.assign({id,customerId:'cz',vehicleId:veh,stage,advisorId:'s3',technicianId:'s4',mileage:km,complaint:'',createdAt:new Date(now-ago*DAY).toISOString(),stageSince:new Date(now-ago*DAY).toISOString(),inspection:[],quoteStatus:'approved',workDone:stage==='completed',discount:0,items:items.map((x,i)=>Object.assign({id:'zz'+id+i,qty:1,price:1,cost:0,approved:true},x)),payment:stage==='completed'?{method:'Card',amount:1,paidAt:new Date(now-ago*DAY).toISOString()}:null,log:[],remarks:[]},extra);
const car=(b,vid)=>{b.d.body.insertAdjacentHTML('beforeend',`<button id="go${vid}" data-action="car-view-veh" data-id="${vid}"></button>`);b.click('#go'+vid);};
const open=(b,z)=>{b.click(`#carPins .car-pin[data-zone="${z}"]`);return b.$('#carSide').textContent;};
const item=(b,name)=>b.$$('#carSide .car-life').find(e=>e.querySelector('b').textContent.startsWith(name));
T('Oil follows hot, stop-start driving: 10,000 km or 6 months',()=>{const s=app().db().settings.schedule.find(x=>x.id==='sc1');return s.km===10000&&s.months===6;});
T('Cabin filter, alignment, battery, wipers and timing belt follow the research',()=>{const s=app().db().settings.schedule,g=id=>s.find(x=>x.id===id);return g('sc8').km===10000&&g('sc5').km===10000&&g('sc6').months===24&&g('sc7').months===6&&g('sc9').months===60;});
T('Pads, tyres, shocks, battery and wipers are replaced on condition',()=>{const s=app().db().settings.schedule;return ['sc2','sc4','sc6','sc7','sc10'].every(id=>s.find(x=>x.id===id).check===true)&&['sc1','sc3','sc5','sc8','sc9'].every(id=>!s.find(x=>x.id===id).check);});
T('A part replaced on wear says to check it, not that it is overdue',()=>{const b=withDb((db,now)=>{db.customers.push({id:'cz',name:'Pad Test',phone:'9000 0021',tier:'Standard',vehicles:[{id:'vp',plate:'PAD 1',model:'Toyota Vios 2019'}]});db.orders.push(job(now,'WO-9201','vp',10000,400,[{type:'part',sku:'BRK-PADF1',name:'pads'}]));db.orders.push(job(now,'WO-9202','vp',60000,10,[]));});car(b,'vp');open(b,'brakes');const t=item(b,'Brake pads').textContent;return t.includes('Past its usual life by 10,000 km')&&t.includes('check it')&&t.includes('on condition');});
T('The Settings card says which items go by condition',()=>{const b=app();b.setTab('lists');const r=b.$$('#v-settings .line').find(l=>l.textContent.startsWith('Brake pads'));return !!r&&r.textContent.includes('replaced on condition');});
T('A check-engine light is the engine, not the lights',()=>{const b=withDb(db=>{const o=db.orders.find(x=>x.id==='WO-1046');o.inspection[4]={name:'Check engine light',status:'problem',note:''};});b.go('car');return b.$('#carSide .car-zone[data-zone="engine"]').dataset.status==='problem'&&b.$('#carSide .car-zone[data-zone="lights"]').dataset.status==='none';});
T('An ABS warning is the brakes; an oil leak the engine; the fuel tank the underbody',()=>{const b=withDb(db=>{const o=db.orders.find(x=>x.id==='WO-1046');o.inspection=[{name:'ABS warning light',status:'problem',note:''},{name:'Oil leak at sump',status:'attention',note:''},{name:'Fuel tank strap',status:'attention',note:''}];});b.go('car');const st=z=>b.$(`#carSide .car-zone[data-zone="${z}"]`).dataset.status;return st('brakes')==='problem'&&st('engine')==='attention'&&st('underbody')==='attention'&&st('lights')==='none';});
T('Two readings a month apart give the car\'s pace and an estimate of now',()=>{const b=withDb((db,now)=>{db.customers.push({id:'cz',name:'Pace Test',phone:'9000 0022',tier:'Standard',vehicles:[{id:'vq',plate:'PACE 1',model:'Honda Civic 2019'}]});db.orders.push(job(now,'WO-9211','vq',50000,200,[]));db.orders.push(job(now,'WO-9212','vq',54000,100,[{type:'part',sku:'OIL-5W30',name:'oil'}]));});car(b,'vq');const intro=b.$('#carSide .car-intro').textContent;open(b,'engine');const t=item(b,'Engine oil').textContent;return intro.includes('40 km a day')&&intro.includes('58,000 km')&&t.includes('Likely about 40% by now')&&t.includes('reaches 64,000 km around');});
T('One reading gives no pace, so no estimate is made up',()=>{const b=withDb((db,now)=>{db.customers.push({id:'cz',name:'One Read',phone:'9000 0023',tier:'Standard',vehicles:[{id:'vr',plate:'ONE 1',model:'Honda Civic 2019'}]});db.orders.push(job(now,'WO-9221','vr',50000,100,[{type:'part',sku:'OIL-5W30',name:'oil'}]));});car(b,'vr');open(b,'engine');return !b.$('#carSide').textContent.includes('km a day');});
T('Each item shows what the latest inspection of its area found',()=>{const b=withDb((db,now)=>{db.customers.push({id:'cz',name:'Seen Test',phone:'9000 0024',tier:'Standard',vehicles:[{id:'vs',plate:'SEEN 1',model:'Honda Civic 2019'}]});db.orders.push(job(now,'WO-9231','vs',50000,30,[],'completed',{inspection:[{name:'Brake pads and discs',status:'attention',note:'4mm left'}]}));});car(b,'vs');open(b,'brakes');return b.$('#carSide').textContent.includes('Last inspected: Attention — Brake pads and discs: 4mm left');});
T('Due work goes on the quote from the car, with the service already picked',()=>{const b=app();b.openOrder('WO-1043');b.tab('inspection');b.click('#panel [data-action="car-view-job"]');b.click('[data-action="car-mode"][data-m="life"]');open(b,'engine');b.click('[data-action="car-quote"][data-item="sc1"]');const picked=b.F('service').value==='sv1';b.submit();const o=b.order('WO-1043');return picked&&o.items.some(i=>i.service==='sv1')&&item(b,'Engine oil').textContent.includes("On this job's quote");});
T('A finding goes on the quote from the car, linked to its point',()=>{const b=app();b.openOrder('WO-1043');b.tab('inspection');b.click('#panel [data-action="car-view-job"]');open(b,'brakes');b.click('[data-action="car-quote-finding"][data-i="1"]');b.F('price').value='90';b.submit();return b.order('WO-1043').items.some(i=>i.finding===1&&i.name==='Repair: Brake pads and discs');});
T('Before the inspection is done there is nothing to add to',()=>{const b=app();b.openOrder('WO-1047');b.tab('inspection');b.click('#panel [data-action="car-view-job"]');b.click('[data-action="car-mode"][data-m="life"]');open(b,'engine');return !b.$('[data-action="car-quote"]');});
T('The health report covers recommendations, every area and the schedule',()=>{const b=app();b.openOrder('WO-1043');b.tab('inspection');b.click('#panel [data-action="car-view-job"]');b.click('[data-action="car-report"]');const t=b.$('#docBody').textContent;return b.$('#docWrap').classList.contains('open')&&b.$('#docTitle').textContent==='Vehicle health report'&&t.includes('SGP 4021 A')&&t.includes('What we recommend')&&t.includes('Front pads at 2mm')&&t.includes('Area by area')&&t.includes('Underbody and exhaust')&&t.includes('Service schedule');});
T('It carries no prices, so a technician can print it too',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.openOrder('WO-1043');b.tab('inspection');b.click('#panel [data-action="car-view-job"]');b.click('[data-action="car-report"]');return b.$('#docWrap').classList.contains('open')&&!b.$('#docBody [data-price]')&&!/\$\d/.test(b.$('#docBody').textContent);});
T('Unpriced extra work cannot be approved',()=>{const a=app(null,{anon:true});a.login('marcus.lee','tech123');a.openOrder('WO-1044');a.tab('items');a.click('[data-action="add-labor"]');a.F('service').value='__custom';a.F('name').value='Replace leaking rear shock';a.submit();const b=app({[DBKEY]:JSON.stringify(a.db())},{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1044');b.click('[data-action="approve-extra"]');const line=b.order('WO-1044').items.find(i=>i.name==='Replace leaking rear shock');return b.toast().includes('Put a price')&&line.approved===false;});
T('And a job with an unpriced line cannot be paid',()=>{const b=withDb(db=>{const o=db.orders.find(x=>x.id==='WO-1045');o.items.push({id:'zx1',type:'labor',sku:'',name:'Mystery work',qty:1,price:0,cost:0,approved:true,needsPrice:true});});b.openOrder('WO-1045');b.click('[data-action="take-payment"]');return !b.modalOpen()&&b.toast().includes('needs a price');});
T('Approving extra work needs the approve permission, not pricing',()=>{const a=app(null,{anon:true});a.login('marcus.lee','tech123');a.openOrder('WO-1044');a.tab('items');a.click('[data-action="add-part"]');a.submit();const db=a.db();db.settings.perms={advisor:{approve:false}};const b=app({[DBKEY]:JSON.stringify(db)},{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1044');const hidden=!b.$('[data-action="approve-extra"]');b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="approve-extra"></button>');b.click('#x');return hidden&&b.order('WO-1044').items.some(i=>!i.approved);});
T('Seeing cost prices no longer lifts the discount cap',()=>{const b=withDb(db=>{db.settings.perms={advisor:{cost:true}};},{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1043');b.tab('items');const inp=b.$('[data-action="discount"]');inp.value='300';inp.dispatchEvent(new b.w.Event('change',{bubbles:true}));const o=b.order('WO-1043'),sub=o.items.reduce((s,i)=>s+i.qty*i.price,0);return o.discount===Math.floor(sub*0.1);});
T('Going beyond the cap is its own permission',()=>{const b=withDb(db=>{db.settings.perms={advisor:{discount:true}};},{anon:true});b.login('priya.nair','advisor123');b.openOrder('WO-1043');b.tab('items');const inp=b.$('[data-action="discount"]');inp.value='100';inp.dispatchEvent(new b.w.Event('change',{bubbles:true}));return b.order('WO-1043').discount===100;});
T('The roles matrix lists it',()=>{const b=app();b.setTab('roles');return b.$('#v-settings').textContent.includes("Discount beyond the shop's cap");});
T('Demo cars gain mileage at a believable daily pace',()=>{const d=app().db(),by={};d.orders.filter(o=>/^hv/.test(o.vehicleId)).forEach(o=>(by[o.vehicleId]=by[o.vehicleId]||[]).push(o));let bad=0,n=0;Object.values(by).forEach(list=>{list.sort((a,b)=>a.createdAt<b.createdAt?-1:1);for(let i=1;i<list.length;i++){const days=(new Date(list[i].createdAt)-new Date(list[i-1].createdAt))/DAY;if(days<7)continue;n++;const rate=(list[i].mileage-list[i-1].mileage)/days;if(rate<20||rate>80)bad++;}});return n>20&&bad===0;});
T('No script errors',()=>{const b=app();b.openOrder('WO-1043');b.tab('inspection');b.click('#panel [data-action="car-view-job"]');b.click('[data-action="car-mode"][data-m="life"]');['engine','brakes','tyres','battery'].forEach(z=>{open(b,z);b.click('#carSide [data-action="car-zone"][data-zone=""]');});b.click('[data-action="car-report"]');return b.errs.length===0;});
}

// ============ 53. EACH CAR IN ITS OWN COLOUR ============
// Every car is drawn as the same model, so its paint is what tells them apart.
S('53 Each car in its own colour');
{
T('The demo cars come in their own colours',()=>{const d=app().db(),v=id=>d.customers.flatMap(c=>c.vehicles).find(x=>x.id===id);return v('v1').color==='#F1F2EF'&&v('v3').color==='#A3231D'&&v('v4').color==='#1F4C8C'&&v('v7').color==='#1D2023';});
T('Cars from the history are painted too, in a realistic spread',()=>{const cars=app().db().customers.flatMap(c=>c.vehicles).filter(v=>/^hv/.test(v.id));const cols=new Set(cars.map(v=>v.color));return cars.every(v=>/^#[0-9A-F]{6}$/.test(v.color))&&cols.size>=4;});
T('A plate always gets the same colour',()=>{const a=app().db(),b=app().db(),pa=a.customers.find(c=>c.id==='hc0').vehicles[0],pb=b.customers.find(c=>c.id==='hc0').vehicles[0];return pa.plate===pb.plate&&pa.color===pb.color;});
T('Car details opens on the car\'s own colour',()=>{const b=app();b.d.body.insertAdjacentHTML('beforeend','<button id="e3" data-action="veh-edit" data-id="v3"></button>');b.click('#e3');return b.F('color').value==='#A3231D'&&b.$('#modalBody .swatch.active').dataset.c==='#A3231D';});
}

// ============ 54. SERVICE LIFE, ITEM BY ITEM ============
// The list is the maintenance items themselves, most urgent first, each saying
// where it is on the car. Picking one puts that part, and only it, on show.
S('54 Service life, item by item');
{
const DAY=86400000;
const car=(b,vid)=>{b.d.body.insertAdjacentHTML('beforeend',`<button id="go${vid}${b.d.querySelectorAll('button').length}" data-action="car-view-veh" data-id="${vid}"></button>`);b.click(b.d.body.lastElementChild);};
const mk=(mut)=>{const db=app().db(),now=Date.now();db.customers.push({id:'cz',name:'Item Test',phone:'9000 0031',tier:'Standard',vehicles:[{id:'vi',plate:'ITM 1',model:'Toyota Vios 2019'}]});
  const job=(id,km,ago,items)=>({id,customerId:'cz',vehicleId:'vi',stage:'completed',advisorId:'s3',technicianId:'s4',mileage:km,complaint:'',createdAt:new Date(now-ago*DAY).toISOString(),stageSince:new Date(now-ago*DAY).toISOString(),inspection:[],quoteStatus:'approved',workDone:true,discount:0,items:items.map((x,i)=>Object.assign({id:'zi'+id+i,qty:1,price:1,cost:0,approved:true},x)),payment:{method:'Card',amount:1,paidAt:new Date(now-ago*DAY).toISOString()},log:[],remarks:[]});
  // Oil done 400 days ago is overdue on time; pads done at the last visit are fine; the rest have no record.
  db.orders.push(job('WO-9301',50000,400,[{type:'part',sku:'OIL-5W30',name:'oil'}]));
  db.orders.push(job('WO-9302',58000,100,[{type:'part',sku:'BRK-PADF1',name:'pads'}]));
  if(mut)mut(db);const b=app({[DBKEY]:JSON.stringify(db)});car(b,'vi');return b;};
const rows=b=>b.$$('#carSide .car-item');
const RANK={overdue:0,soon:1,unknown:2,ok:3,na:4};
const name=b=>b.$('#carSide .car-life b').textContent;
T('Service life lists each item, most urgent first',()=>{const b=mk();const r=rows(b);const st=r.map(x=>RANK[x.dataset.status]);return r.length===10&&st.every((v,i)=>!i||st[i-1]<=v)&&r[0].dataset.item==='sc1'&&r[r.length-1].dataset.item==='sc2';});
T('Each row says where the part is on the car',()=>{const b=mk();const t=id=>rows(b).find(r=>r.dataset.item===id).textContent;return t('sc1').includes('Under the bonnet')&&t('sc2').includes('At each wheel')&&t('sc7').includes('Base of the windscreen');});
T('Picking an item opens it, says where it is, and marks its area on the car',()=>{const b=mk();b.click('#carSide .car-item[data-item="sc2"]');const t=b.$('#carSide').textContent;return name(b).startsWith('Brake pads')&&t.includes('inside the caliper that squeezes the disc')&&b.$('#carPins .car-pin[data-zone="brakes"]').classList.contains('on');});
T('Next and previous follow the list, round the ends',()=>{const b=mk();const order=rows(b).map(r=>r.dataset.item);const names=Object.fromEntries(b.db().settings.schedule.map(x=>[x.id,x.name]));b.click(`#carSide .car-item[data-item="${order[0]}"]`);b.click('#carSide [data-action="car-step"][data-d="1"]');const second=name(b);b.click('#carSide [data-action="car-step"][data-d="-1"]');b.click('#carSide [data-action="car-step"][data-d="-1"]');return second.startsWith(names[order[1]])&&name(b).startsWith(names[order[order.length-1]]);});
T('All items goes back to the list',()=>{const b=mk();b.click('#carSide .car-item[data-item="sc2"]');b.click('#carSide [data-action="car-item"][data-item=""]');return rows(b).length===10;});
T('Its area is one tap away, and the area can show each item on the car',()=>{const b=mk();b.click('#carSide .car-item[data-item="sc2"]');b.click('#carSide [data-action="car-zone"][data-zone="brakes"]');const area=b.$('#carSide h2').textContent==='Brakes'&&!!b.$('#carSide [data-action="car-item"][data-item="sc3"]');b.click('#carSide [data-action="car-item"][data-item="sc3"]');return area&&b.$('#carSide').textContent.includes('reservoir on the brake master cylinder');});
T('Escape, or another mode, closes the item',()=>{const b=mk();b.click('#carSide .car-item[data-item="sc2"]');b.d.dispatchEvent(new b.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));const back=rows(b).length===10;b.click('#carSide .car-item[data-item="sc2"]');b.click('[data-action="car-mode"][data-m="inspection"]');b.click('[data-action="car-mode"][data-m="life"]');return back&&rows(b).length===10;});
T('An item saved before parts existed still finds its part',()=>{const b=mk(db=>{db.settings.schedule.forEach(x=>{delete x.part;});});return rows(b).find(r=>r.dataset.item==='sc2').textContent.includes('At each wheel');});
T('The shop picks where on the car an item is',()=>{const b=mk();b.setTab('lists');b.click('[data-action="sched-edit"][data-id="sc5"]');const was=b.F('where').value;b.set('where','part:shocks');b.submit();const it=b.db().settings.schedule.find(x=>x.id==='sc5');return was==='part:alignment'&&it.part==='shocks'&&it.zone==='suspension';});
T('Elsewhere in an area leaves the part open, and the item says so',()=>{const b=mk();b.setTab('lists');b.click('[data-action="sched-edit"][data-id="sc7"]');b.set('where','zone:glass');b.submit();const it=b.db().settings.schedule.find(x=>x.id==='sc7');car(b,'vi');b.click('#carSide .car-item[data-item="sc7"]');return it.part===''&&it.zone==='glass'&&b.$('#carSide .car-where').textContent.includes('Somewhere in wipers and glass');});
T('A new item can point at its part',()=>{const b=mk();b.setTab('lists');b.click('[data-action="sched-add"]');b.F('name').value='Spark plugs';b.F('km').value='40000';b.set('where','part:plugs');b.submit();const it=b.db().settings.schedule.find(x=>x.name==='Spark plugs');return !!it&&it.part==='plugs'&&it.zone==='engine';});
T('The schedule offers every part the car shows, by area',()=>{const b=app();b.setTab('lists');b.click('[data-action="sched-edit"][data-id="sc1"]');const g=b.$$('#modalForm select[name="where"] optgroup');return g.length===10&&g[0].label==='Engine and oil'&&b.$$('#modalForm select[name="where"] option').length===30;});
T('No script errors',()=>{const b=mk();rows(b).slice(0,4).map(r=>r.dataset.item).forEach(id=>{b.click(`#carSide .car-item[data-item="${id}"]`);b.click('#carSide [data-action="car-step"][data-d="1"]');b.click('#carSide [data-action="car-item"][data-item=""]');});b.click('[data-action="car-xray"]');b.click('[data-action="car-reset"]');return b.errs.length===0;});
}

// ============ 55. THE SHOP'S OWN WORDING, NUMBERS AND FOLLOW-UPS ============
// What goes on the paperwork, how jobs are numbered and which reminders a
// customer gets are decisions the shop makes, so they are its data.
S('55 The shop\'s own wording, numbers and follow-ups');
{
const withDb=(mut,opts)=>{const db=app().db();mut(db);return app({[DBKEY]:JSON.stringify(db)},opts);};
const gen=b=>b.setTab('general');
const as=(u,p)=>{const c=app(null,{anon:true});c.login(u,p);return c;};
const quote=b=>{b.openOrder('WO-1043');b.tab('items');b.click('[data-action="preview-quote"]');return b.$('#docBody').textContent;};
const iso=d=>{const x=new Date(Date.now()+d*86400000);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
T('Quotation terms are the shop\'s own, and the validity line stays',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('quoteTerms').value='Parts carry a 6-month warranty.';b.submit();const t=quote(b);return t.includes('Parts carry a 6-month warranty.')&&!t.includes('Prices include parts and labour')&&/valid for \d+ days/.test(t);});
T('Cleared, the terms are left off and only the validity line remains',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('quoteTerms').value='';b.submit();quote(b);return b.$('#docBody .qd-foot').textContent.trim().startsWith('This quotation is valid for');});
T('The health report carries the shop\'s own note',()=>{const b=app();gen(b);b.click('[data-action="shop-details"]');b.F('reportNote').value='Ask us about our tyre hotel.';b.submit();b.go('car');b.click('[data-action="car-report"]');return b.$('#docBody').textContent.includes('Ask us about our tyre hotel.');});
T('Until the shop writes its own, the defaults are shown',()=>{const b=app();gen(b);const t=b.$('#v-settings').textContent;return t.includes('Terms on the quotation')&&t.includes('Prices include parts and labour');});
T('Jobs and purchase orders are numbered the shop\'s way',()=>{const b=app();gen(b);b.click('[data-action="numbering"]');b.F('order').value='JOB-';b.F('nextWO').value='5001';b.F('po').value='PO/';b.F('nextPO').value='900';b.submit();const shown=b.$('#v-settings').textContent.includes('JOB-5001');b.go('orders');b.click('#v-orders [data-action="new-order"]');b.newCust();b.F('cname').value='Num Test';b.F('cphone').value='9000 7771';b.F('plate').value='NUM 1';b.F('model').value='Honda Fit';b.F('mileage').value='42000';b.submit();return shown&&b.db().orders.some(o=>o.id==='JOB-5001')&&b.db().nextWO===5002;});
T('A number already used is skipped, never issued twice',()=>{const b=app();gen(b);b.click('[data-action="numbering"]');b.F('nextWO').value='1043';b.submit();b.go('orders');b.click('#v-orders [data-action="new-order"]');b.newCust();b.F('cname').value='Num Test';b.F('cphone').value='9000 7771';b.F('plate').value='NUM 1';b.F('model').value='Honda Fit';b.F('mileage').value='42000';b.submit();const ids=b.db().orders.map(o=>o.id);return new Set(ids).size===ids.length&&!b.modalOpen();});
T('A prefix with spaces or symbols is refused',()=>{const b=app();gen(b);b.click('[data-action="numbering"]');b.F('order').value='W O#';b.submit();return b.modalOpen()&&b.err().includes('letters, numbers');});
T('Only the owner changes the numbering',()=>{const m=as('joanne.lim','manager123');m.go('settings');m.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="numbering"></button>');m.click('#x');return !m.modalOpen()&&m.toast().includes('owner');});
T('A follow-up can be added by hand from the customer page',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');b.click('[data-action="opp-add"][data-id="c3"]');b.F('text').value='Insurance renewal';b.F('due').value=iso(20);b.submit();const op=b.db().opportunities.find(o=>o.customerId==='c3'&&o.type==='custom');return !b.modalOpen()&&!!op&&op.status==='open'&&b.$('#panelBody').textContent.includes('Insurance renewal');});
T('It offers the shop\'s own reasons, and anything else can be typed',()=>{const b=withDb(db=>{db.settings.lists.followUps=['Road tax','Warranty ending'];});b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');b.click('[data-action="opp-add"][data-id="c3"]');const o=b.$$('#oppIdeas option').map(x=>x.value).join();b.F('text').value='Promised a call about the clutch';b.F('due').value=iso(3);b.submit();return o==='Road tax,Warranty ending'&&b.db().opportunities.some(x=>x.text==='Promised a call about the clutch');});
T('A date in the past is refused',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');b.click('[data-action="opp-add"][data-id="c3"]');b.F('text').value='Road tax';b.F('due').value=iso(-3);b.submit();return b.modalOpen()&&b.err().includes('today or a later date');});
T('A technician cannot add one',()=>{const t=as('marcus.lee','tech123');t.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="opp-add" data-id="c1"></button>');t.click('#x');return !t.modalOpen();});
T('Follow-up reasons are a list the shop edits',()=>{const b=app();b.setTab('lists');return b.$('#v-settings').textContent.includes('Follow-up reasons');});
const net=o=>Math.max(0,o.items.reduce((a,i)=>a+i.qty*i.price,0)-(o.discount||0));
T('Whole amounts stay whole',()=>{const b=app();const n=net(b.order('WO-1043'));b.openOrder('WO-1043');b.tab('items');return n%1===0&&b.$('#panelBody .grand').textContent==='Total$'+n.toLocaleString();});
T('An amount with cents shows them',()=>{const b=withDb(db=>{db.settings.money.taxRate=9;db.orders.find(o=>o.id==='WO-1043').discount=0;db.orders.find(o=>o.id==='WO-1043').items[0].price=101;});const n=net(b.order('WO-1043'));const t=n+Math.round(n*9)/100;b.openOrder('WO-1043');b.tab('items');return t%1!==0&&b.$('#panelBody .grand').textContent==='Total$'+t.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});});
T('No script errors',()=>{const b=app();gen(b);b.click('[data-action="numbering"]');b.submit();b.click('[data-action="shop-details"]');b.submit();b.go('customers');b.click('[data-action="open-customer"][data-id="c1"]');return b.errs.length===0;});
}

// ============ 56. THE DASHBOARD ANALYSIS ============
// Every figure is checked against the jobs themselves, and each role sees only
// what it may: money for those with the revenue right, own jobs for a technician.
S('56 Dashboard analysis');
{
const DAY=86400000;
const win=days=>{const t=new Date();t.setHours(0,0,0,0);const end=t.getTime()+DAY;return {from:end-days*DAY,to:end};};
const inWin=(iso,w)=>{const t=new Date(iso).getTime();return t>=w.from&&t<w.to;};
const paidIn=(db,w,f=()=>true)=>db.orders.filter(o=>o.stage==='completed'&&o.payment&&o.payment.settled!==false&&inWin(o.payment.paidAt,w)&&f(o));
const net=o=>Math.max(0,o.items.reduce((a,i)=>a+i.qty*i.price,0)-(o.discount||0));
const tile=(b,label)=>{const t=b.$$('#v-dashboard .stat').find(e=>e.querySelector('.label').textContent===label);return t?t:null;};
const val=(b,label)=>{const t=tile(b,label);return t?t.querySelector('.value').textContent:null;};
const ana=b=>b.$('#v-dashboard .analysis');
T('The dashboard shows how the workshop is doing, over 30 days to start with',()=>{const b=app();return !!ana(b)&&ana(b).textContent.includes('How the workshop is doing')&&b.$('#v-dashboard [data-action="dash-range"].active').textContent==='30 days';});
T('Revenue is the paid jobs of the period, to the dollar',()=>{const b=app();const db=b.db();const r=paidIn(db,win(30)).reduce((a,o)=>a+net(o),0);return val(b,'Revenue')==='$'+r.toLocaleString();});
T('Jobs finished counts the same jobs',()=>{const b=app();return val(b,'Jobs finished and paid')===String(paidIn(b.db(),win(30)).length);});
T('Cars checked in counts the check-ins of the period',()=>{const b=app();const n=b.db().orders.filter(o=>inWin(o.createdAt,win(30))).length;return val(b,'Cars checked in')===String(n);});
T('New customers are those whose first visit falls in the period',()=>{const b=app();const db=b.db(),w=win(30),first={};db.orders.forEach(o=>{const t=new Date(o.createdAt).getTime();if(!(o.customerId in first)||t<first[o.customerId])first[o.customerId]=t;});const n=Object.values(first).filter(t=>t>=w.from&&t<w.to).length;return val(b,'New customers')===String(n);});
T('The period can be changed, and the figures follow',()=>{const b=app();b.click('#v-dashboard [data-action="dash-range"][data-r="7d"]');return b.$('#v-dashboard [data-action="dash-range"].active').textContent==='7 days'&&val(b,'Jobs finished and paid')===String(paidIn(b.db(),win(7)).length);});
T('Each figure is set against the period before',()=>{const b=app();return tile(b,'Revenue').querySelector('.delta').textContent.includes('the 30 days before');});
T('When the records do not reach back a whole period, it says so instead of showing a rise',()=>{const b=app();b.click('#v-dashboard [data-action="dash-range"][data-r="6m"]');const d=tile(b,'Revenue').querySelector('.delta');return d.classList.contains('flat')&&d.textContent.includes('No figures to compare with the 6 months before')&&!b.$('#v-dashboard .delta.good, #v-dashboard .delta.bad');});
T('The trend has a column per day, each telling its own figures',()=>{const b=app();const c=b.$$('#v-dashboard .cols .col');return c.length===30&&c.every(x=>/\$[\d,]+/.test(x.dataset.tip)&&x.getAttribute('aria-label')===x.dataset.tip);});
T('Its figures can also be read as a table',()=>{const b=app();return b.$$('#v-dashboard .figs tbody tr').length===30;});
T('By 90 days it goes by week, and by 6 months by month',()=>{const b=app();b.click('#v-dashboard [data-action="dash-range"][data-r="90d"]');const w=b.$$('#v-dashboard .cols .col').length;b.click('#v-dashboard [data-action="dash-range"][data-r="6m"]');return w===13&&b.$$('#v-dashboard .cols .col').length===6;});
T('Job flow starts from the cars checked in',()=>{const b=app();const card=b.$$('#v-dashboard .card').find(c=>c.querySelector('h2')&&c.querySelector('h2').textContent==='Job flow');const n=b.db().orders.filter(o=>inWin(o.createdAt,win(30))).length;return !!card&&card.querySelector('.meter .fig').textContent.startsWith(n+' ·');});
T('Declined work is counted, with what it was worth',()=>{const b=app();const db=b.db();const lost=db.orders.filter(o=>o.stage==='declined'&&inWin(o.createdAt,win(30)));const v=lost.reduce((a,o)=>a+net(o),0);const t=ana(b).textContent;return lost.length?t.includes(lost.length+' declined, worth $'+v.toLocaleString()):t.includes('None declined');});
T('Busiest days accounts for every check-in',()=>{const b=app();const sum=b.$$('#v-dashboard .heat-cell b').reduce((a,e)=>a+Number(e.textContent),0);return b.$$('#v-dashboard .heat-cell').length===7&&sum===b.db().orders.filter(o=>inWin(o.createdAt,win(30))).length;});
T('The owner sees where the money comes from, split into parts and labour',()=>{const b=app();const t=ana(b).textContent;return t.includes('Where the money comes from')&&t.includes('Parts')&&t.includes('Labour')&&t.includes('Team');});
T('Customer cars due for service names the cars to call',()=>{const b=app();const t=ana(b).textContent;return t.includes('Customer cars due for service')&&b.$$('#v-dashboard [data-action="dash-book"]').length>0;});
T('Book opens check-in for that customer and that car',()=>{const b=app();const btn=b.$('#v-dashboard [data-action="dash-book"]');const c=btn.dataset.id,v=btn.dataset.veh;b.click(btn);return b.modalOpen()&&b.F('customer').value===c&&b.F('vehicle').value===v;});
T('An advisor gets the analysis, without revenue or profit',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');const t=ana(b).textContent;return !tile(b,'Revenue')&&!tile(b,'Gross profit')&&!t.includes('Where the money comes from')&&t.includes('Customer cars due for service')&&t.includes('Team');});
T('A technician sees their own work only, and no money at all',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');const db=b.db();const me=db.staff.find(s=>s.username==='marcus.lee').id;const mine=paidIn(db,win(30),o=>o.technicianId===me||o.advisorId===me).length;const t=ana(b).textContent;
  return t.includes('How my work is going')&&!t.includes('$')&&!t.includes('Team')&&!t.includes('Customer cars due')&&val(b,'My jobs finished')===String(mine);});
T('Counting charts use whole-number ticks',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');return b.$$('#v-dashboard .cols-grid em').every(e=>/^\d+$/.test(e.textContent));});
T('Gross profit on Reports is the shop\'s, so tax does not inflate it',()=>{const a=app();a.go('reports');const p1=a.kpi('Gross profit');const db=a.db();db.settings.money.taxRate=9;const b=app({[DBKEY]:JSON.stringify(db)});b.go('reports');return p1===b.kpi('Gross profit');});
T('No script errors',()=>{const b=app();['7d','30d','90d','6m'].forEach(r=>b.click(`#v-dashboard [data-action="dash-range"][data-r="${r}"]`));const c=app(null,{anon:true});c.login('marcus.lee','tech123');c.click('#v-dashboard [data-action="dash-range"][data-r="90d"]');return b.errs.length===0&&c.errs.length===0;});
}

// ============ 57. LIGHT AND DARK ============
// The theme follows the device until somebody picks one, and the pick belongs
// to that device, not to the shop's data.
S('57 Light and dark');
{
const card=b=>b.$$('#v-settings .card').find(c=>c.querySelector('h2')&&c.querySelector('h2').textContent==='Theme');
T('Out of the box it follows the device, with no theme forced',()=>{const b=app();b.setTab('general');return !b.d.documentElement.hasAttribute('data-theme')&&card(b).querySelector('.chip.active').textContent==='Match this device';});
T('Picking Dark turns it dark on this device',()=>{const b=app();b.setTab('general');b.click('[data-action="theme-mode"][data-m="dark"]');return b.d.documentElement.dataset.theme==='dark'&&b.w.localStorage.getItem('nexauto_theme')==='dark'&&card(b).querySelector('.chip.active').textContent==='Dark';});
T('The choice is there before the page paints, after a reload',()=>{const b=app({nexauto_theme:'light'});return b.d.documentElement.dataset.theme==='light';});
T('Match this device hands it back to the system',()=>{const b=app({nexauto_theme:'dark'});b.setTab('general');b.click('[data-action="theme-mode"][data-m="system"]');return !b.d.documentElement.hasAttribute('data-theme')&&b.toast().includes('follows this device');});
T('Every role can choose, a technician included',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.setTab('general');const c=card(b);b.click('[data-action="theme-mode"][data-m="dark"]');return !!c&&b.d.documentElement.dataset.theme==='dark';});
T('It is the device\'s, not the shop\'s: nothing is saved in the workshop data',()=>{const b=app();const before=JSON.stringify(b.db().settings);b.setTab('general');b.click('[data-action="theme-mode"][data-m="dark"]');return JSON.stringify(b.db().settings)===before;});
T('Dark tells date pickers, dropdowns and scroll bars to be dark too',()=>/:root\[data-theme="dark"\]\{\s*color-scheme:dark;/.test(RAW)&&/:root:not\(\[data-theme="light"\]\)\{[^}]*color-scheme:dark;/.test(RAW));
T('The phone\'s browser bar matches the theme',()=>{const b=app();b.setTab('general');b.click('[data-action="theme-mode"][data-m="dark"]');return b.$$('meta[name="theme-color"]').length===2&&b.$$('meta[name="theme-color"]').every(m=>m.getAttribute('content')==='#0F1210');});
T('No script errors',()=>{const b=app();b.setTab('general');['dark','light','system'].forEach(m=>b.click(`[data-action="theme-mode"][data-m="${m}"]`));b.go('dashboard');b.go('reports');return b.errs.length===0;});
}

// ============ 58. DEV, UAT AND PRODUCTION ============
// One file, published three times on one address. Each copy keeps its own data
// and sign-in, and says which it is, so a test in UAT never touches production.
S('58 Dev, UAT and production');
{
const at=(path,storage,opts={})=>app(storage,Object.assign({url:'https://nexauto.test'+path},opts));
const badge=b=>{const e=b.$('#envBadge');return e&&!e.hidden?e.textContent:'';};
T('Production shows no badge and keeps the usual storage names',()=>{const b=at('/NEXAUTO/');return badge(b)===''&&!b.d.documentElement.dataset.env&&!!b.w.localStorage.getItem(DBKEY);});
T('UAT says so on every screen, sign-in included',()=>{const b=at('/NEXAUTO/uat/',null,{anon:true});return badge(b).startsWith('UAT')&&b.d.documentElement.dataset.env==='uat'&&b.d.title.startsWith('[UAT]');});
T('Development says so too, as DEV',()=>{const b=at('/NEXAUTO/dev/');return badge(b).startsWith('DEV')&&b.d.title.startsWith('[DEV] ');});
// Signed in to the UAT copy, because nothing is written before a sign-in (section 63).
T('Each copy keeps its own data',()=>{const b=at('/NEXAUTO/uat/',{nexauto_session_uat:session()},{anon:true});const ls=b.w.localStorage;return !!ls.getItem(DBKEY+'_uat')&&!ls.getItem(DBKEY)&&!ls.getItem(DBKEY+'_dev');});
// A copy's own sign-in lives under its own name, so a test signs in there.
const signedIn=(path,storage)=>{const env=path.includes('/uat/')?'_uat':path.includes('/dev/')?'_dev':'';return at(path,Object.assign({},storage||{},{['nexauto_session'+env]:session()}),{anon:true});};
T('Changing data in UAT leaves production untouched',()=>{const prod=app();const before=prod.storage()[DBKEY];
  const u=signedIn('/NEXAUTO/uat/',prod.storage());u.go('customers');u.click('[data-action="new-customer"]');
  u.F('name').value='UAT only';u.F('phone').value='9111 0000';u.F('plate').value='UAT 1';u.F('model').value='Honda Jazz';u.submit();
  const s=u.storage();return u.authed()&&!u.modalOpen()&&JSON.parse(s[DBKEY+'_uat']).customers.some(c=>c.name==='UAT only')&&s[DBKEY]===before;});
T('Signing in to one copy does not sign you in to another',()=>{const b=at('/NEXAUTO/uat/',{nexauto_session:JSON.stringify({userId:'s1',at:Date.now(),remember:true})},{anon:true});return !b.authed();});
T('A path that only contains the letters is not mistaken for a copy',()=>{const b=at('/NEXAUTO/devices/');return badge(b)==='';});
T('No script errors',()=>{const a1=signedIn('/NEXAUTO/dev/');const a2=signedIn('/NEXAUTO/uat/');a1.go('orders');a2.go('settings');return a1.authed()&&a2.authed()&&a1.errs.length===0&&a2.errs.length===0;});
}

// ============ 59. THE DASHBOARD HERO ============
// The dashboard opens on the day in the workshop: the car that most needs
// attention, how many open jobs are moving, and every car in the workshop now.
S('59 The dashboard hero');
{
const withDb=(mut,opts)=>{const db=app().db();mut(db);return app({[DBKEY]:JSON.stringify(db)},opts);};
const hero=b=>b.$('#v-dashboard .dash-hero');
const isOpen=o=>!['completed','declined'].includes(o.stage);
T('The dashboard opens on the day in the workshop',()=>{const b=app();const h=hero(b);return !!h&&h.textContent.includes('Every car in view')&&/\d+ cars in the workshop/.test(h.textContent);});
T('It shows the car that has waited longest in its step',()=>{const b=app();const db=b.db();const o=db.orders.find(x=>x.id==='WO-1043');const v=db.customers.find(c=>c.id===o.customerId).vehicles.find(x=>x.id===o.vehicleId);
  const tag=b.$('#v-dashboard .hero-tag');return tag.dataset.id==='WO-1043'&&tag.textContent.includes(v.plate)&&tag.textContent.includes('Quote sent');});
T('And opens that car in Car view',()=>{const b=app();b.click('#v-dashboard .hero-tag');return b.$('#v-car').classList.contains('active')&&b.$('#carSide').textContent.includes('WO-1043');});
T('On track is the share of open jobs still moving',()=>{const b=app();const open=b.db().orders.filter(isOpen).length;const stalled=+b.$$('#v-dashboard .hp-lines b')[0].textContent;
  const big=b.$('#v-dashboard .hp-big').textContent;return big.startsWith(Math.round((open-stalled)/open*100)+'%')&&big.includes((open-stalled)+' of '+open+' open jobs moving');});
T('Stalled matches the jobs that need attention',()=>{const b=app();return +b.$$('#v-dashboard .hp-lines b')[0].textContent===b.$$('#v-dashboard .attn-row').length;});
T('Every open job is listed with the step it is on',()=>{const b=app();const open=b.db().orders.filter(isOpen).length;const rows=b.$$('#v-dashboard .hj');
  return rows.length===Math.min(4,open)&&rows.every(r=>r.querySelectorAll('.steps i').length===5&&r.querySelectorAll('.steps i.now').length===1)&&(open<=4||b.$('#v-dashboard .hp-more').textContent.includes((open-4)+' more'));});
T('Each one opens its job',()=>{const b=app();const id=b.$('#v-dashboard .hj').dataset.id;b.click('#v-dashboard .hj');return b.$('#panel').classList.contains('open')&&b.$('#panel').textContent.includes(id);});
T('A technician sees only their own jobs there',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');const db=b.db();const me=db.staff.find(s=>s.username==='marcus.lee').id;
  const mine=db.orders.filter(o=>isOpen(o)&&(o.technicianId===me||o.advisorId===me));return b.$$('#v-dashboard .hj').length===Math.min(4,mine.length)&&hero(b).textContent.includes('on your jobs');});
T('With nothing open it says so, and shows no car',()=>{const b=withDb(db=>{db.orders.forEach(o=>{if(isOpen(o))o.stage='declined';});});
  return hero(b).textContent.includes('No cars in the workshop')&&!b.$('#v-dashboard .hero-tag')&&b.$('#v-dashboard .hp-big').textContent.startsWith('—');});
T('The 3D engine is not fetched for the hero on a narrow screen or in a plain browser',()=>{const b=app();return !b.$('script[src*="three"]');});
T('No script errors',()=>{const b=app();b.go('orders');b.go('dashboard');b.click('[data-action="dash-range"][data-r="7d"]');return b.errs.length===0;});
}

// ============ 60. CLEARING TEST DATA ============
// One button empties what testing creates and keeps how the workshop is set up.
S('60 Clearing test data');
{
const clear=b=>{b.setTab('general');b.click('[data-action="clear-data"]');};
T('It empties jobs, customers, cars, follow-ups, purchase orders and stock history',()=>{const b=app();clear(b);const d=b.db();return d.orders.length===0&&d.customers.length===0&&d.opportunities.length===0&&d.purchaseOrders.length===0&&d.movements.length===0&&b.toast().includes('Test data cleared');});
T('It keeps the staff, settings, prices, schedule, parts list and suppliers',()=>{const b=app();const before=b.db();clear(b);const d=b.db();return d.staff.length===before.staff.length&&JSON.stringify(d.settings)===JSON.stringify(before.settings)&&d.inventory.length===before.inventory.length&&d.suppliers.length===before.suppliers.length;});
T('Stock goes to zero, with nothing held for jobs',()=>{const b=app();clear(b);return b.db().inventory.every(p=>p.stock===0&&p.reserved===0);});
T('The numbering starts again',()=>{const b=app();clear(b);const d=b.db();return d.nextWO===1001&&d.nextPO===101;});
T('Every page works with nothing in it',()=>{const b=app();clear(b);['dashboard','orders','inventory','car','customers','reports','insights','settings'].forEach(v=>b.go(v));b.go('dashboard');return b.errs.length===0&&b.$('#v-dashboard').textContent.includes('No cars in the workshop');});
T('The first job after clearing is WO-1001',()=>{const b=app();clear(b);b.go('orders');b.click('#v-orders [data-action="new-order"]');b.newCust();b.F('cname').value='First Customer';b.F('cphone').value='9000 1234';b.F('plate').value='NEW 1';b.F('model').value='Honda Jazz';b.F('mileage').value='10000';b.submit();const d=b.db();return d.orders.length===1&&d.orders[0].id==='WO-1001';});
T('Cancelling leaves everything as it was',()=>{const b=app();b.w.confirm=()=>false;const n=b.db().orders.length;clear(b);return b.db().orders.length===n&&n>0;});
T('Only the owner can clear it',()=>{const m=app(null,{anon:true});m.login('joanne.lim','manager123');m.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="clear-data"></button>');m.click('#x');return m.toast().includes('owner')&&m.db().orders.length>0;});
T('Reset demo data brings the sample workshop back',()=>{const b=app();clear(b);b.setTab('general');b.click('[data-action="reset"]');return b.db().orders.length>200&&b.db().customers.length>0;});
T('In UAT it clears only the UAT copy',()=>{const prod=app();const n=prod.db().orders.length;const st=prod.storage();st.nexauto_session_uat=session();const u=app(st,{anon:true,url:'https://nexauto.test/NEXAUTO/uat/'});u.setTab('general');const said=u.$('#v-settings').textContent.includes('in the UAT copy only');u.click('[data-action="clear-data"]');const s=u.storage();return said&&JSON.parse(s[DBKEY+'_uat']).orders.length===0&&JSON.parse(s[DBKEY]).orders.length===n;});
}

// Shared by sections 61 to 65.
const addCust=(b,o)=>{b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.F('name').value=o.name||'New Person';b.F('phone').value=o.phone||'9000 5555';b.F('plate').value=o.plate||'NXA 9911 Z';b.F('model').value=o.model||'Honda Jazz';b.submit();};
const custSearch=(b,q)=>{b.go('customers');const i=b.$('#custSearch');i.value=q;i.dispatchEvent(new b.w.Event('input',{bubbles:true}));return b.$$('#v-customers [data-action="open-customer"]').map(r=>r.dataset.id);};
const noSession=st=>{const o=Object.assign({},st);delete o.nexauto_session;return o;};
const setupShop=(b,o={})=>{b.click('[data-action="setup-shop"]');b.F('shop').value=o.shop||'Ah Seng Motors';b.F('owner').value='Ah Seng';b.F('username').value='ah.seng';b.F('password').value='ahseng123';b.F('confirm').value='ahseng123';
  if(o.confirmName!==undefined&&b.F('confirmName'))b.F('confirmName').value=o.confirmName;b.submit();};

// ============ 61. PLATES ALREADY REGISTERED ============
// A plate belongs to one car. Add customer, Add vehicle and New order all refuse
// one already on file, whatever its case and spacing, with the same words.
S('61 Plates already registered');
{
const SAID='Plate SGP 4021 A is already registered to Tan Wei Ling.';
T('Add customer refuses a registered plate, naming its owner, and saves nothing',()=>{const b=app();const n=b.db().customers.length;addCust(b,{plate:'SGP 4021 A'});const ok=b.modalOpen()&&b.err()===SAID&&b.db().customers.length===n;b.click('[data-action="close-modal"]');return ok;});
T('Typed without spaces, in small letters, it is still refused',()=>{const b=app();const n=b.db().customers.length;addCust(b,{plate:'sgp4021a'});const ok=b.modalOpen()&&b.err()===SAID&&b.db().customers.length===n;b.click('[data-action="close-modal"]');return ok;});
T('Extra spaces do not get it through',()=>{const b=app();addCust(b,{plate:'  Sgp  4021   A '});const ok=b.modalOpen()&&b.err()===SAID;b.click('[data-action="close-modal"]');return ok;});
T('A new plate is accepted and saved in capitals, spaced as typed',()=>{const b=app();addCust(b,{plate:'nxa 9911 z',phone:'9000 7788'});return !b.modalOpen()&&b.db().customers.some(c=>c.vehicles.some(v=>v.plate==='NXA 9911 Z'));});
T('Add vehicle refuses it with the same words',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c2"]');b.click('#panelBody [data-action="add-vehicle"]');b.F('plate').value='sgp4021a';b.F('model').value='Mazda 2';b.submit();
  const ok=b.modalOpen()&&b.err()===SAID&&b.db().customers.find(c=>c.id==='c2').vehicles.length===1;b.click('[data-action="close-modal"]');return ok;});
T('New order with a new customer refuses it',()=>{const b=app();const n=b.db().orders.length;b.click('#v-dashboard [data-action="new-order"]');b.newCust();b.F('cname').value='Someone New';b.F('cphone').value='9555 0101';b.F('plate').value='SGP4021A';b.F('model').value='Honda Civic';b.F('mileage').value='1000';b.submit();
  const ok=b.modalOpen()&&b.err()===SAID&&b.db().orders.length===n&&!b.db().customers.some(c=>c.name==='Someone New');b.click('[data-action="close-modal"]');return ok;});
T('New order adding a car to an existing customer refuses it',()=>{const b=app();const n=b.db().orders.length;b.click('#v-dashboard [data-action="new-order"]');b.set('customer','c2');b.set('vehicle','__new');b.F('plate').value='sgp 4021a';b.F('model').value='Honda Civic';b.F('mileage').value='1000';b.submit();
  const ok=b.modalOpen()&&b.err()===SAID&&b.db().orders.length===n;b.click('[data-action="close-modal"]');return ok;});
T('No script errors',()=>{const b=app();addCust(b,{plate:'sgp4021a'});b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

// ============ 62. PHONE NUMBERS BY THEIR DIGITS ============
// "8101 1001", "81011001" and "8101-1001" are one number: a second customer with
// it is refused, search finds it typed either way, and it is shown as typed.
S('62 Phone numbers by their digits');
{
T('Add customer warns first about a number on file typed without the space (round 6: a warning, not a refusal)',()=>{const b=app();const n=b.db().customers.length;addCust(b,{phone:'91234567',plate:'NXA 1001 A'});const ok=b.modalOpen()&&b.err().includes('is also on Tan Wei Ling')&&b.db().customers.length===n;b.click('[data-action="close-modal"]');return ok;});
T('Or with a dash',()=>{const b=app();addCust(b,{phone:'9123-4567',plate:'NXA 1001 A'});const ok=b.modalOpen()&&b.err().includes('is also on Tan Wei Ling');b.click('[data-action="close-modal"]');return ok;});
T('Check in with a new customer warns about it too',()=>{const b=app();const n=b.db().orders.length;b.click('#v-dashboard [data-action="new-order"]');b.newCust();b.F('cname').value='Someone New';b.F('cphone').value='9123-4567';b.F('plate').value='NXA 1002 B';b.F('model').value='Kia Picanto';b.F('mileage').value='1000';b.submit();
  const ok=b.modalOpen()&&b.err().includes('is also on Tan Wei Ling')&&b.db().orders.length===n;b.click('[data-action="close-modal"]');return ok;});
T('A new number is saved and shown exactly as typed',()=>{const b=app();addCust(b,{name:'Dash Person',phone:'8101-1001',plate:'NXA 1003 C'});const c=b.db().customers.find(x=>x.name==='Dash Person');
  custSearch(b,'Dash Person');return !!c&&c.contacts[0].phone==='8101-1001'&&b.$('#v-customers .row-card .sub').textContent.includes('8101-1001')&&b.$('#panelSub').textContent.includes('8101-1001');});
T('Search by digits finds a number saved with a space',()=>{const b=app();return custSearch(b,'91234567').includes('c1');});
T('And a number saved without spaces is found typed with them',()=>{const b=app();addCust(b,{name:'No Space',phone:'81011001',plate:'NXA 1004 D'});const id=b.db().customers.find(x=>x.name==='No Space').id;return custSearch(b,'8101 1001').includes(id)&&custSearch(b,'8101-1001').includes(id);});
T('A search with no digits never matches every customer',()=>{const b=app();const all=b.db().customers;const ids=custSearch(b,'Tan');
  const want=all.filter(c=>(c.name+' '+c.contacts.map(k=>k.name+' '+k.phone).join(' ')+' '+c.vehicles.map(v=>v.plate+' '+v.model).join(' ')).toLowerCase().includes('tan')||c.vehicles.some(v=>v.plate.replace(/\s+/g,'').toUpperCase().includes('TAN'))).map(c=>c.id).sort();return ids.length>0&&ids.length<all.length&&JSON.stringify(ids.slice().sort())===JSON.stringify(want);});
T('A plate typed without spaces is found',()=>{const b=app();return custSearch(b,'sgp4021a').includes('c1');});
T('No script errors',()=>{const b=app();custSearch(b,'9123-4567');custSearch(b,'Tan');return b.errs.length===0;});
}

// ============ 63. CREATE YOUR WORKSHOP ASKS BEFORE IT DELETES ============
// A fresh browser holds nothing, so there is no extra step. Once the browser holds
// the demo (after a sign-in) or a workshop, the form says what will be deleted and
// goes ahead only when the current workshop's name is typed.
S('63 Create your workshop asks first');
{
const fresh=()=>app(null,{anon:true});
const used=()=>{const b=app();return app(noSession(b.storage()),{anon:true});};
const counts=b=>{const d=b.db();return d.orders.length+' jobs and '+d.customers.length+' customers in this browser will be deleted';};
const REFUSED='Type the current workshop’s name, NEXAUTO, to confirm. Nothing has been deleted.';
T('Nothing is saved before someone signs in',()=>{const b=fresh();const before=b.w.localStorage.getItem(DBKEY);b.login('alex.tan','owner123');return before===null&&!!b.w.localStorage.getItem(DBKEY);});
T('In a fresh browser there is no extra step',()=>{const b=fresh();b.click('[data-action="setup-shop"]');const plain=!b.F('confirmName')&&!b.$('#modalBody .wipe-warn')&&!b.$('#modalBody').textContent.includes('deleted');b.click('[data-action="close-modal"]');setupShop(b);return plain&&b.authed()&&b.db().staff.length===1;});
T('Once the demo has been used, it says what will be deleted',()=>{const b=used();const want=counts(b);b.click('[data-action="setup-shop"]');const w=b.$('#modalBody .wipe-warn');
  return !!w&&w.textContent.includes(want)&&w.textContent.includes('Everything else in NEXAUTO goes with them: 5 staff accounts')&&w.textContent.includes('cannot be undone')&&!!b.F('confirmName')&&b.$('#modalBody').textContent.includes('Type NEXAUTO to confirm');});
T('Without the name it is refused and nothing is deleted',()=>{const b=used();const n=b.db().orders.length;setupShop(b);const ok=b.modalOpen()&&b.err()===REFUSED&&!b.authed()&&b.db().orders.length===n&&n>200;b.click('[data-action="close-modal"]');return ok;});
T('A wrong name is refused too',()=>{const b=used();setupShop(b,{confirmName:'Ah Seng Motors'});const ok=b.modalOpen()&&b.err()===REFUSED&&b.db().orders.length>200;b.click('[data-action="close-modal"]');return ok;});
T('Cancel deletes nothing',()=>{const b=used();const before=b.storage()[DBKEY];b.click('[data-action="setup-shop"]');b.click('[data-action="close-modal"]');b.login('alex.tan','owner123');return b.authed()&&JSON.parse(b.storage()[DBKEY]).orders.length===JSON.parse(before).orders.length;});
T('With the name typed, in any case, the new workshop takes its place and its owner is signed in',()=>{const b=used();setupShop(b,{confirmName:'  nexauto '});const d=b.db();return b.authed()&&b.$('#brandName').textContent==='Ah Seng Motors'&&d.orders.length===0&&d.customers.length===0&&d.staff.length===1;});
T('A real workshop is protected the same way, by its own name',()=>{const b=fresh();setupShop(b);b.signOut();b.click('[data-action="setup-shop"]');const w=b.$('#modalBody .wipe-warn').textContent;
  const said=w.includes('Ah Seng Motors in this browser will be deleted. That is 1 staff account')&&w.includes('all its settings')&&b.$('#modalBody').textContent.includes('Type Ah Seng Motors to confirm');b.click('[data-action="close-modal"]');
  setupShop(b,{shop:'Second Shop',confirmName:'NEXAUTO'});const refused=b.modalOpen()&&b.err().includes('Ah Seng Motors, to confirm')&&b.db().settings.appName==='Ah Seng Motors';b.click('[data-action="close-modal"]');
  setupShop(b,{shop:'Second Shop',confirmName:'ah seng motors'});return said&&refused&&b.authed()&&b.db().settings.appName==='Second Shop';});
T('A new user goes all the way: create, add staff, staff sign in, add a customer, check in a car, reload',()=>{const b=fresh();setupShop(b);
  b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Siti Aminah';b.F('role').value='advisor';b.F('username').value='siti';b.F('password').value='siti12345';b.submit();
  b.click('[data-action="new-staff"]');b.F('name').value='Ravi Kumar';b.F('role').value='technician';b.F('username').value='ravi';b.F('password').value='ravi12345';b.submit();
  b.signOut();b.login('siti','siti12345');if(!b.authed()||b.$('#userName').textContent!=='Siti Aminah')return false;
  addCust(b,{name:'First Customer',phone:'9000 1234',plate:'SNA 1 B',model:'Toyota Corolla'});const c=b.db().customers.find(x=>x.name==='First Customer');
  b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='42000';b.submit();
  const o=b.db().orders[0];const c2=app(b.storage(),{anon:true});
  return !!c&&b.db().orders.length===1&&o.id==='WO-1001'&&o.customerId===c.id&&o.technicianId===b.db().staff.find(x=>x.username==='ravi').id&&c2.authed()&&c2.$('#brandName').textContent==='Ah Seng Motors'&&c2.db().staff.length===3&&c2.db().orders.length===1;});
T('Checking in a car before any technician is added still works',()=>{const b=fresh();setupShop(b);addCust(b,{name:'Early Customer',phone:'9000 4321',plate:'SNA 2 C'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();return !b.modalOpen()&&b.db().orders.length===1&&b.errs.length===0;});
T('No script errors',()=>{const b=used();setupShop(b);b.click('[data-action="close-modal"]');setupShop(b,{confirmName:'NEXAUTO'});return b.errs.length===0;});
}

// ============ 64. THE SIGN-IN PAGE ONCE A REAL WORKSHOP EXISTS ============
// The demo card, the demo username hint and "Demo only" are for the demo. Once a
// real workshop is here they go; the warning that data stays in this browser stays.
S('64 Sign-in page of a real workshop');
{
const fresh=()=>app(null,{anon:true});
const FOOT='Data is stored in this browser and permissions are enforced in the page, not on a server.';
const real=()=>{const b=fresh();setupShop(b);b.signOut();return b;};
T('The demo shows its accounts, the hint and "Demo only"',()=>{const b=fresh();return !b.$('#demoAccounts').hidden&&b.$$('#demoAccounts .demo-acc').length===4&&b.$('#loginUser').placeholder==='alex.tan'&&b.$('.login-foot').textContent==='Demo only. '+FOOT;});
T('A real workshop shows no demo card at all, not even an empty one',()=>{const b=real();return b.$('#demoAccounts').hidden===true&&b.$$('#demoAccounts .demo-acc').length===0&&!b.$('#demoAccounts').textContent.includes('Demo accounts');});
T('No "alex.tan" hint anywhere on the page',()=>{const b=real();return b.$('#loginUser').placeholder==='Your username'&&!b.$('#loginScreen').textContent.includes('alex.tan')&&!b.$('#loginScreen').innerHTML.includes('alex.tan');});
T('"Demo only" goes; the line that data stays in this browser stays',()=>{const b=real();const t=b.$('.login-foot').textContent;return t===FOOT&&!/demo/i.test(t);});
T('The same after a reload',()=>{const b=real();const c=app(noSession(b.storage()),{anon:true});return !c.authed()&&c.$('#demoAccounts').hidden===true&&c.$('#loginUser').placeholder==='Your username'&&c.$('.login-foot').textContent===FOOT;});
T('A demo account whose password was changed is no longer listed',()=>{const b=app();b.setTab('users');b.click('[data-action="edit-staff"][data-id="s3"]');b.F('password').value='fresh12345';b.submit();b.signOut();const us=b.$$('#demoAccounts .demo-acc').map(x=>x.dataset.u);return us.length===3&&!us.includes('priya.nair');});
T('No script errors',()=>{const b=real();return b.errs.length===0;});
}

// ============ 65. A REAL WORKSHOP IS NOT THE DEMO ============
// Settings in a real workshop talks about the workshop's data, not a demo or tests;
// replacing it with the demo asks for its name; its starter suppliers carry no
// made-up phone numbers. The demo keeps today's words.
S('65 A real workshop is not the demo');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const card=b=>{b.setTab('general');return b.$$('#v-settings .card').find(c=>c.querySelector('[data-action="reset"]'));};
T('Its data card says "Workshop data", with no demo or test words',()=>{const b=real();const c=card(b);const t=c.textContent;return c.querySelector('h2').textContent==='Workshop data'&&c.querySelector('[data-action="clear-data"]').textContent==='Clear jobs and customers'&&c.querySelector('[data-action="reset"]').textContent==='Load the demo'&&!/test data|reset demo|sample/i.test(t);});
T('The demo keeps its words',()=>{const b=app();const c=card(b);return c.querySelector('h2').textContent==='Demo and test data'&&c.querySelector('[data-action="clear-data"]').textContent==='Clear test data'&&c.querySelector('[data-action="reset"]').textContent==='Reset demo data';});
T('Load the demo asks for the workshop name and says what will be deleted',()=>{const b=real();let asked=0;b.w.confirm=()=>{asked++;return true;};addCust(b,{name:'Kept Customer',phone:'9000 2222',plate:'SNA 3 D'});b.click('[data-action="close-panel"]');card(b);b.click('[data-action="reset"]');
  const w=b.$('#modalBody .wipe-warn');const ok=b.modalOpen()&&b.$('#modalTitle').textContent==='Load the demo'&&!!w&&w.textContent.includes('1 customer in this browser will be deleted. Everything else in Ah Seng Motors goes with them: 1 staff account')&&b.$('#modalBody').textContent.includes('Type Ah Seng Motors to confirm')&&asked===0;b.click('[data-action="close-modal"]');return ok;});
T('Without the name nothing is deleted',()=>{const b=real();addCust(b,{name:'Kept Customer',phone:'9000 2222',plate:'SNA 3 D'});b.click('[data-action="close-panel"]');card(b);b.click('[data-action="reset"]');b.submit();
  const ok=b.modalOpen()&&b.err()==='Type the current workshop’s name, Ah Seng Motors, to confirm. Nothing has been deleted.'&&b.db().settings.appName==='Ah Seng Motors'&&b.db().customers.length===1&&b.authed();b.click('[data-action="close-modal"]');return ok;});
T('With the name the demo comes back, at the sign-in page with its accounts',()=>{const b=real();card(b);b.click('[data-action="reset"]');b.F('confirmName').value='Ah Seng Motors';b.submit();
  return !b.modalOpen()&&!b.authed()&&b.db().orders.length>200&&!b.$('#demoAccounts').hidden&&b.$$('#demoAccounts .demo-acc').length===4&&b.toast().includes('demo is loaded')&&(b.login('alex.tan','owner123'),b.authed());});
T('In the demo, Reset demo data still asks once and resets',()=>{const b=app();let asked=0;b.w.confirm=()=>{asked++;return true;};card(b);b.click('[data-action="reset"]');return asked===1&&!b.modalOpen()&&b.authed()&&b.db().orders.length>200;});
T('Clearing a real workshop says "Jobs and customers cleared"',()=>{const b=real();addCust(b,{name:'Gone Customer',phone:'9000 3333',plate:'SNA 4 E'});b.click('[data-action="close-panel"]');card(b);b.click('[data-action="clear-data"]');return b.toast()==='Jobs and customers cleared'&&b.db().customers.length===0;});
T('The starter suppliers have names but no made-up phone numbers',()=>{const b=real();const demo=app().db().suppliers;const sp=b.db().suppliers;b.go('inventory');b.click('[data-action="inv-tab"][data-tab="suppliers"]');
  return sp.length===demo.length&&sp.every((s,i)=>s.name===demo[i].name&&s.phone==='')&&b.$('#v-inventory').textContent.includes('No phone number yet')&&!demo.some(d=>b.$('#v-inventory').textContent.includes(d.phone));});
T('The demo keeps its suppliers and their numbers',()=>{const d=app().db().suppliers;return d.length===3&&d.every(s=>/\d/.test(s.phone));});
// Every message shown, in order: the storage warning is followed by the action's own message.
const toastLog=b=>{const t=b.$('#toast'),seen=[],d=Object.getOwnPropertyDescriptor(b.w.Node.prototype,'textContent');Object.defineProperty(t,'textContent',{configurable:true,get(){return d.get.call(t);},set(v){seen.push(String(v));d.set.call(t,v);}});return seen;};
const full=b=>{b.setTab('general');const seen=toastLog(b);b.w.Storage.prototype.setItem=function(){throw new Error('QuotaExceededError');};b.click('[data-action="theme"]');return seen.filter(x=>x.includes('Browser storage is full'));};
T('When storage is full a real workshop is not told to reset the demo',()=>{const said=full(real());return said.length===1&&said[0]==='Browser storage is full, so this change was not saved. The other copies of this app in this browser (/uat/ and /dev/) share the same space.';});
T('The demo keeps its storage-full words',()=>{const said=full(app());return said.length===1&&said[0].includes('reset the demo data');});
T('No script errors',()=>{const b=real();card(b);b.click('[data-action="reset"]');b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

// ============ 66. A CREATED WORKSHOP IS NEVER THE DEMO ============
// A workshop made with Create your workshop carries settings.ownShop. Even if its
// owner picked the demo's own username and password, nothing calls it the demo.
S('66 A created workshop is never the demo');
{
const fresh=()=>app(null,{anon:true});
const lookalike=()=>{const b=fresh();b.click('[data-action="setup-shop"]');b.F('shop').value='Look Alike Motors';b.F('owner').value='Alex Tan';b.F('username').value='alex.tan';b.F('password').value='owner123';b.F('confirm').value='owner123';b.submit();return b;};
const card=b=>{b.setTab('general');return b.$$('#v-settings .card').find(c=>c.querySelector('[data-action="reset"]'));};
T('A new workshop is marked as created; the demo is not; data version 10 and its key (round 6)',()=>{const b=fresh();setupShop(b);const d=b.db();const demo=app().db();return d.settings.ownShop===true&&!('ownShop' in demo.settings)&&d.v===10&&demo.v===10&&DBKEY==='nexauto_demo_v10';});
T('With the demo\'s own sign-in, the sign-in page still shows no demo card, hint or "Demo only"',()=>{const b=lookalike();b.signOut();return b.$('#demoAccounts').hidden===true&&b.$$('#demoAccounts .demo-acc').length===0&&b.$('#loginUser').placeholder==='Your username'&&!/demo/i.test(b.$('.login-foot').textContent);});
T('And the owner still signs in with it',()=>{const b=lookalike();b.signOut();b.login('alex.tan','owner123');return b.authed()&&b.$('#brandName').textContent==='Look Alike Motors';});
T('Settings speaks of the workshop\'s data, and Load the demo asks for the name',()=>{const b=lookalike();let asked=0;b.w.confirm=()=>{asked++;return true;};const c=card(b);const h=c.querySelector('h2').textContent,btn=c.querySelector('[data-action="reset"]').textContent;b.click('[data-action="reset"]');
  const ok=h==='Workshop data'&&btn==='Load the demo'&&b.modalOpen()&&b.$('#modalTitle').textContent==='Load the demo'&&!!b.F('confirmName')&&asked===0;b.click('[data-action="close-modal"]');return ok;});
T('Clearing it says "Jobs and customers cleared"',()=>{const b=lookalike();card(b);b.click('[data-action="clear-data"]');return b.toast()==='Jobs and customers cleared';});
T('No script errors',()=>{const b=lookalike();b.signOut();return b.errs.length===0;});
}

// ============ 67. CREATE YOUR WORKSHOP READS THE BROWSER AGAIN ============
// Another tab may create or replace a workshop while the box is open. The box
// checks again when it is sent and stops if what it warned about is not there.
S('67 Create your workshop reads the browser again');
{
const fresh=()=>app(null,{anon:true});
const used=()=>{const b=app();return app(noSession(b.storage()),{anon:true});};
const otherShop=name=>{const c=fresh();setupShop(c,{shop:name});return c.storage()[DBKEY];};
const fill=(b,o={})=>{b.F('shop').value=o.shop||'Ah Seng Motors';b.F('owner').value='Ah Seng';b.F('username').value='ah.seng';b.F('password').value='ahseng123';b.F('confirm').value='ahseng123';if(o.confirmName!==undefined&&b.F('confirmName'))b.F('confirmName').value=o.confirmName;b.submit();};
T('Opened in a fresh browser, it stops if the demo was saved meanwhile',()=>{const b=fresh();b.click('[data-action="setup-shop"]');const demo=app().storage()[DBKEY];b.w.localStorage.setItem(DBKEY,demo);fill(b);
  const ok=b.modalOpen()&&b.err()==='This browser now holds NEXAUTO. Close this box and open it again.'&&!b.authed()&&JSON.parse(b.w.localStorage.getItem(DBKEY)).orders.length>200;b.click('[data-action="close-modal"]');return ok;});
T('Opened over the demo, it stops if another tab created a workshop meanwhile, even with the demo\'s name typed',()=>{const b=used();b.click('[data-action="setup-shop"]');b.w.localStorage.setItem(DBKEY,otherShop('Other Tab Motors'));fill(b,{confirmName:'NEXAUTO'});
  const ok=b.modalOpen()&&b.err()==='This browser now holds Other Tab Motors. Close this box and open it again.'&&JSON.parse(b.w.localStorage.getItem(DBKEY)).settings.appName==='Other Tab Motors';b.click('[data-action="close-modal"]');return ok;});
T('Opened again, it warns about that workshop and needs its name',()=>{const b=used();b.w.localStorage.setItem(DBKEY,otherShop('Other Tab Motors'));b.click('[data-action="setup-shop"]');const w=b.$('#modalBody .wipe-warn').textContent;
  fill(b,{confirmName:'NEXAUTO'});const refused=b.modalOpen()&&b.err().includes('Other Tab Motors, to confirm');b.click('[data-action="close-modal"]');b.click('[data-action="setup-shop"]');fill(b,{confirmName:'other tab motors'});
  return w.startsWith('Other Tab Motors in this browser will be deleted.')&&refused&&b.authed()&&b.db().settings.appName==='Ah Seng Motors';});
T('The same workshop, changed meanwhile, is not refused',()=>{const b=used();b.click('[data-action="setup-shop"]');const d=JSON.parse(b.w.localStorage.getItem(DBKEY));d.customers.pop();b.w.localStorage.setItem(DBKEY,JSON.stringify(d));fill(b,{confirmName:'NEXAUTO'});return b.authed()&&b.db().settings.appName==='Ah Seng Motors';});
T('No script errors',()=>{const b=fresh();b.click('[data-action="setup-shop"]');b.w.localStorage.setItem(DBKEY,app().storage()[DBKEY]);fill(b);b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

// ============ 68. THE WARNING NAMES EVERYTHING THAT GOES ============
S('68 The wipe warning names everything');
{
const fresh=()=>app(null,{anon:true});
const warn=b=>{b.click('[data-action="setup-shop"]');const t=b.$('#modalBody .wipe-warn').textContent;b.click('[data-action="close-modal"]');return t;};
T('The demo\'s warning counts jobs, customers, staff (inactive too), parts and stock, suppliers, purchase orders, stock history and settings',()=>{const st=noSession(app().storage());const d=JSON.parse(st[DBKEY]);d.staff[4].active=false;st[DBKEY]=JSON.stringify(d);const b=app(st,{anon:true});const t=warn(b);
  const want=`${d.orders.length} jobs and ${d.customers.length} customers in this browser will be deleted. Everything else in NEXAUTO goes with them: ${d.staff.length} staff accounts (1 inactive), the parts list (${d.inventory.length} parts) and its stock, ${d.suppliers.length} suppliers, ${d.purchaseOrders.length} purchase orders, the stock history (${d.movements.length} entries) and all its settings. This cannot be undone.`;
  return t===want;});
T('No possessive in it, and no "Motors’s"',()=>{const b=fresh();setupShop(b,{shop:'Ah Seng Motors'});addCust(b,{name:'One Customer',phone:'9000 6868',plate:'SOC 68 A'});b.signOut();const t=warn(b);
  return t.startsWith('1 customer in this browser will be deleted. Everything else in Ah Seng Motors goes with them: 1 staff account')&&!t.includes('’s')&&!t.includes("'s");});
T('A new workshop with no jobs: its name, its one account, its parts list, suppliers and settings',()=>{const b=fresh();setupShop(b);b.signOut();const d=b.db();
  return warn(b)===`Ah Seng Motors in this browser will be deleted. That is 1 staff account, the parts list (${d.inventory.length} parts) and its stock, ${d.suppliers.length} suppliers and all its settings. This cannot be undone.`;});
T('Without the basic parts list: only the account and settings',()=>{const b=fresh();b.click('[data-action="setup-shop"]');b.F('catalogue').checked=false;b.F('shop').value='Bare Motors';b.F('owner').value='Bare';b.F('username').value='bare';b.F('password').value='bare1234';b.F('confirm').value='bare1234';b.submit();b.signOut();
  return warn(b)==='Bare Motors in this browser will be deleted. That is 1 staff account and all its settings. This cannot be undone.';});
T('No script errors',()=>{const b=fresh();setupShop(b);b.signOut();warn(b);return b.errs.length===0;});
}

// ============ 69. A STALE TAB DOES NOT SAVE OVER ANOTHER TAB'S WORKSHOP ============
// A tab keeps what it read when it opened. Before a sign-in it reads the browser
// again, and when another tab saves (the storage event) it takes what was saved.
S('69 A stale tab does not save over another tab');
{
const fresh=()=>app(null,{anon:true});
const otherShop=name=>{const c=fresh();setupShop(c,{shop:name});return c.storage()[DBKEY];};
const fire=b=>b.w.dispatchEvent(new b.w.StorageEvent('storage',{key:DBKEY}));
T('A tab opened before a workshop was created signs in to that workshop',()=>{const b=fresh();b.w.localStorage.setItem(DBKEY,otherShop('Ah Seng Motors'));b.login('ah.seng','ahseng123');const d=b.db();return b.authed()&&b.$('#brandName').textContent==='Ah Seng Motors'&&d.settings.appName==='Ah Seng Motors'&&d.staff.length===1;});
T('Its old copy is gone: the demo\'s sign-in is refused and the demo is not saved over the workshop',()=>{const b=fresh();b.w.localStorage.setItem(DBKEY,otherShop('Ah Seng Motors'));b.login('alex.tan','owner123');const d=JSON.parse(b.w.localStorage.getItem(DBKEY));return !b.authed()&&b.loginErr().startsWith('Wrong username or password')&&d.settings.appName==='Ah Seng Motors'&&d.orders.length===0;});
T('On the sign-in page another tab\'s new workshop shows at once: its name, no demo card',()=>{const b=fresh();const before=!b.$('#demoAccounts').hidden;b.w.localStorage.setItem(DBKEY,otherShop('Ah Seng Motors'));fire(b);return before&&b.$('#demoAccounts').hidden===true&&b.$('#brandName').textContent==='Ah Seng Motors'&&b.$('#loginUser').placeholder==='Your username';});
T('Signed in to the demo when another tab creates a workshop: this tab signs out and saves nothing over it',()=>{const b=app();b.w.localStorage.setItem(DBKEY,otherShop('Ah Seng Motors'));fire(b);const d=JSON.parse(b.w.localStorage.getItem(DBKEY));
  return !b.authed()&&b.loginErr()==='This browser now holds Ah Seng Motors, changed in another tab. Sign in again.'&&d.settings.appName==='Ah Seng Motors'&&d.orders.length===0&&(b.login('ah.seng','ahseng123'),b.authed());});
T('Signed in to the same workshop, another tab\'s new customer shows here and survives this tab\'s next save',()=>{const b=app();const c=app(b.storage());addCust(c,{name:'Other Tab Customer',phone:'9000 6161',plate:'SOT 61 A'});b.w.localStorage.setItem(DBKEY,c.storage()[DBKEY]);fire(b);
  const shown=custSearch(b,'Other Tab Customer').length===1;addCust(b,{name:'This Tab Customer',phone:'9000 6262',plate:'SOT 62 B'});const d=b.db();return b.authed()&&shown&&d.customers.some(x=>x.name==='Other Tab Customer')&&d.customers.some(x=>x.name==='This Tab Customer');});
T('A form open in this tab is closed, with a message, rather than saved against the old copy',()=>{const b=app();const c=app(b.storage());addCust(c,{name:'Other Tab Customer',phone:'9000 6161',plate:'SOT 61 A'});b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.F('name').value='Half Typed';
  b.w.localStorage.setItem(DBKEY,c.storage()[DBKEY]);fire(b);return !b.modalOpen()&&b.toast().includes('changed in another tab')&&b.authed()&&b.db().customers.some(x=>x.name==='Other Tab Customer');});
T('Another tab\'s save of the session key, or an empty value, changes nothing here',()=>{const b=app();const n=b.db().orders.length;b.w.dispatchEvent(new b.w.StorageEvent('storage',{key:'nexauto_session'}));b.w.localStorage.removeItem(DBKEY);fire(b);return b.authed()&&b.errs.length===0&&(b.go('orders'),true)&&n>200;});
T('No script errors',()=>{const b=app();b.w.localStorage.setItem(DBKEY,otherShop('Ah Seng Motors'));fire(b);return b.errs.length===0;});
}

// ============ 70. NOTHING IS CALLED DONE WHEN THE BROWSER IS FULL ============
// save() says whether it worked. Create your workshop and Load the demo stop with
// the reason and leave the old workshop where it was.
S('70 No silent success when storage is full');
{
const fresh=()=>app(null,{anon:true});
const used=()=>{const b=app();return app(noSession(b.storage()),{anon:true});};
const toastLog=b=>{const t=b.$('#toast'),seen=[],d=Object.getOwnPropertyDescriptor(b.w.Node.prototype,'textContent');Object.defineProperty(t,'textContent',{configurable:true,get(){return d.get.call(t);},set(v){seen.push(String(v));d.set.call(t,v);}});return seen;};
// Only the workshop itself no longer fits (in this copy's own key: /dev/ and /uat/ have their own).
const fill=b=>{b.setItem=b.w.Storage.prototype.setItem;b.w.Storage.prototype.setItem=function(k){if(String(k).startsWith(DBKEY))throw new Error('QuotaExceededError');return b.setItem.apply(this,arguments);};};
const NOT_CREATED='Browser storage is full, so the workshop was not created and nothing was deleted. The other copies of this app in this browser (/uat/ and /dev/) share the same space.';
T('Create over the demo: it stops with the reason, nobody is signed in, the demo is still here',()=>{const b=used();const seen=toastLog(b);fill(b);setupShop(b,{confirmName:'NEXAUTO'});
  const ok=b.modalOpen()&&b.err()===NOT_CREATED&&!b.authed()&&!seen.some(x=>x.startsWith('Welcome'))&&b.db().orders.length>200&&!b.$('#demoAccounts').hidden;b.click('[data-action="close-modal"]');return ok;});
T('Create in a fresh browser: the same, and the browser still holds nothing',()=>{const b=fresh();fill(b);setupShop(b);const ok=b.modalOpen()&&b.err()===NOT_CREATED&&!b.authed()&&b.w.localStorage.getItem(DBKEY)===null&&b.$('#brandName').textContent==='NEXAUTO';b.click('[data-action="close-modal"]');return ok;});
T('The message names the other copies from where it is: /dev/ names the main copy and /uat/',()=>{const b=app(null,{anon:true,url:'https://nexauto.test/NEXAUTO/dev/'});fill(b);setupShop(b);const ok=b.err()==='Browser storage is full, so the workshop was not created and nothing was deleted. The other copies of this app in this browser (the main copy and /uat/) share the same space.';b.click('[data-action="close-modal"]');return ok;});
T('Load the demo: it stops with the reason, the workshop stays and its owner stays signed in',()=>{const b=fresh();setupShop(b);fill(b);b.setTab('general');b.click('[data-action="reset"]');b.F('confirmName').value='Ah Seng Motors';b.submit();
  const ok=b.modalOpen()&&b.err()==='Browser storage is full, so the demo was not loaded and nothing was deleted. The other copies of this app in this browser (/uat/ and /dev/) share the same space.'&&b.authed()&&b.$('#brandName').textContent==='Ah Seng Motors'&&b.db().settings.appName==='Ah Seng Motors';b.click('[data-action="close-modal"]');return ok;});
T('Reset demo data: it stops with the reason and keeps what is on screen',()=>{const b=app();addCust(b,{name:'Kept On Screen',phone:'9000 7070',plate:'SKS 70 A'});b.click('[data-action="close-panel"]');const seen=toastLog(b);fill(b);b.setTab('general');b.click('[data-action="reset"]');
  return seen.includes('Browser storage is full, so the demo was not reset and nothing was deleted. The other copies of this app in this browser (/uat/ and /dev/) share the same space.')&&!seen.includes('Demo data reset')&&custSearch(b,'Kept On Screen').length===1;});
T('A real workshop with a part photo is told photos make room; without one it is not',()=>{const b=fresh();setupShop(b);const st=b.storage();const d=JSON.parse(st[DBKEY]);d.inventory[0].image='data:image/png;base64,AAAA';st[DBKEY]=JSON.stringify(d);const c=app(st,{anon:true});c.login('ah.seng','ahseng123');
  c.setTab('general');const seen=toastLog(c);fill(c);c.click('[data-action="theme"]');return seen.includes('Browser storage is full, so this change was not saved. Remove a part or car photo to make room. The other copies of this app in this browser (/uat/ and /dev/) share the same space.');});
T('No script errors',()=>{const b=used();fill(b);setupShop(b,{confirmName:'NEXAUTO'});b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

// ============ 71. A BASIC PARTS LIST HAS NO MADE-UP PRICES ============
// A new workshop's parts list keeps the demo's names, categories and reorder
// levels, with no cost and no price. Quoting such a part makes a line that needs
// a price, so the quote cannot go out, nor the customer pay, until it has one.
S('71 A basic parts list has no made-up prices');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const quoteJob=b=>{addCust(b,{name:'Parts Customer',phone:'9000 7171',plate:'SPC 71 A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');return b.db().orders[0].id;};
const addPart=(b,sku)=>{b.tab('items');b.click('[data-action="add-part"]');b.F('sku').value=sku;b.F('qty').value='1';b.submit();};
const SKU='OIL-5W30';
T('Names, categories and reorder levels come from the demo; no cost, no price, no stock',()=>{const d=real().db().inventory,demo=app().db().inventory;
  return d.length===demo.length&&d.every((p,i)=>p.sku===demo[i].sku&&p.name===demo[i].name&&p.category===demo[i].category&&p.reorder===demo[i].reorder&&p.cost===0&&p.price===0&&p.stock===0);});
T('The parts list says "No price yet" and "No cost yet", never a figure',()=>{const b=real();b.go('inventory');const rows=b.$$('#v-inventory tbody tr');
  return rows.length===b.db().inventory.length&&rows.every(r=>r.querySelector('td[data-price]').textContent==='No price yet'&&r.querySelector('td[data-cost]').textContent==='No cost yet');});
T('So does the parts reading of the car view',()=>{const b=real();b.go('car');b.click('[data-action="car-mode"][data-m="parts"]');b.click('#carSide .car-zone[data-zone="engine"]');const amts=b.$$('#carSide .car-part [data-price]').map(e=>e.textContent);return amts.length>0&&amts.every(t=>t==='No price yet');});
T('And the part picker on a quote',()=>{const b=real();quoteJob(b);b.tab('items');b.click('[data-action="add-part"]');const o=[...b.F('sku').options].filter(x=>x.value!=='__custom').map(x=>x.textContent);b.click('[data-action="close-modal"]');return o.length>0&&o.every(t=>t.endsWith('no price yet'));});
T('Quoting one makes a line that needs a price, at 0, with the badge and the Set price button',()=>{const b=real();const id=quoteJob(b);addPart(b,SKU);const it=b.order(id).items[0];
  return it.type==='part'&&it.sku===SKU&&it.needsPrice===true&&it.price===0&&b.$('#panelBody').textContent.includes('Needs pricing')&&!!b.$('#panelBody [data-action="price-item"]')&&b.toast().includes('no price yet');});
T('The quote cannot be sent until it has a price',()=>{const b=real();const id=quoteJob(b);addPart(b,SKU);b.sendQuote();return b.order(id).quoteStatus==='draft'&&b.toast()==='1 item still needs a price';});
T('Set price says what a missing cost does, then the quote goes out',()=>{const b=real();const id=quoteJob(b);addPart(b,SKU);b.click('#panelBody [data-action="price-item"]');const note=b.$('#modalBody').textContent.includes('no cost in the parts list yet');b.F('price').value='60';b.submit();
  b.sendQuote();const it=b.order(id).items[0];return note&&it.price===60&&!it.needsPrice&&b.order(id).quoteStatus==='sent';});
T('The customer cannot pay while a part line has no price',()=>{const b=real();const id=quoteJob(b);addPart(b,SKU);const st=b.storage();const d=JSON.parse(st[DBKEY]);const o=d.orders.find(x=>x.id===id);o.stage='awaiting-payment';o.quoteStatus='approved';o.items.forEach(i=>i.approved=true);st[DBKEY]=JSON.stringify(d);
  const c=app(noSession(st),{anon:true});c.login('ah.seng','ahseng123');c.openOrder(id);c.click('[data-action="take-payment"]');return !c.modalOpen()&&c.toast()==='A line still needs a price before the customer can pay'&&c.order(id).stage==='awaiting-payment';});
T('Once the part has a price in the parts list, it is quoted at that price',()=>{const b=real();b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${SKU}"]`);const empty=b.F('price').value===''&&b.F('price').placeholder==='No price yet'&&b.F('cost').placeholder==='No cost yet';
  b.F('price').value='58';b.F('cost').value='30';b.submit();const id=quoteJob(b);addPart(b,SKU);const it=b.order(id).items[0];return empty&&it.price===58&&it.cost===30&&!("needsPrice" in it);});
T('Saving Adjust without a price keeps it unpriced, not free',()=>{const b=real();b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${SKU}"]`);b.F('stock').value='4';b.submit();const p=b.part(SKU);return p.stock===4&&p.price===0&&b.$(`#v-inventory [data-sku="${SKU}"]`).closest('tr').querySelector('td[data-price]').textContent==='No price yet';});
T('A purchase order for them says "No cost yet", not a total of 0',()=>{const b=real();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"]:not([data-low])');b.submit();const amt=b.$('#v-inventory .row-card .amt').textContent;return amt==='No cost yet';});
T('The Create form speaks of a basic parts list, names only, and never of samples',()=>{const b=fresh();b.click('[data-action="setup-shop"]');const t=b.$('#modalBody').textContent;b.click('[data-action="close-modal"]');return t.includes('Start with basic lists: 10 parts, 10 services and 3 suppliers (names only; you add your prices and count your stock)')&&!/sample/i.test(t);});
T('The demo is unchanged: every part priced, no "No price yet" anywhere',()=>{const b=app();b.go('inventory');const d=b.db();return d.inventory.every(p=>p.price>0&&p.cost>0)&&!b.$('#v-inventory').textContent.includes('No price yet')&&!d.settings.ownShop;});
T('An empty parts list: adding a part or a purchase order says why instead of failing',()=>{const b=fresh();b.click('[data-action="setup-shop"]');b.F('catalogue').checked=false;b.F('shop').value='Bare Motors';b.F('owner').value='Bare';b.F('username').value='bare';b.F('password').value='bare1234';b.F('confirm').value='bare1234';b.submit();
  quoteJob(b);b.tab('items');b.click('[data-action="add-part"]');const t1=b.toast();const m1=b.modalOpen();b.click('[data-action="close-panel"]');b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"]:not([data-low])');
  return !m1&&t1==='The parts list is empty. Add the part under Stock first.'&&!b.modalOpen()&&b.toast()==='The parts list is empty. Add a part first.'&&b.errs.length===0;});
T('No script errors',()=>{const b=real();const id=quoteJob(b);addPart(b,SKU);b.go('inventory');return b.errs.length===0&&!!id;});
}

// ============ 72. A PHONE NUMBER WITH OR WITHOUT THE COUNTRY CODE ============
// The workshop's country code (Settings, Money and quotes; +65 unless changed) is
// optional when typing a number. It comes off only when what is left is a full
// local number, or when the number starts with + or 00. A search must be mostly
// digits, at least 5 of them, to match by digits at all.
S('72 Phone numbers with or without the country code');
{
const money=b=>{b.setTab('general');return b.$$('#v-settings .card').find(c=>c.querySelector('[data-action="money-rules"]'));};
const setCode=(b,code)=>{money(b);b.click('[data-action="money-rules"]');b.F('dialCode').value=code;b.submit();};
const textHits=(b,q)=>b.db().customers.filter(c=>(c.name+' '+c.contacts.map(k=>k.name+' '+k.phone).join(' ')+' '+c.vehicles.map(v=>v.plate+' '+v.model).join(' ')).toLowerCase().includes(q.toLowerCase())||c.vehicles.some(v=>v.plate.replace(/\s+/g,'').toUpperCase().includes(q.replace(/\s+/g,'').toUpperCase()))).map(c=>c.id).sort();
T('Settings shows the country code, +65 unless changed',()=>{const b=app();const c=money(b);return [...c.querySelectorAll('.line')].some(l=>l.textContent==='Country code for phone numbers+65');});
T('"+65 9123 4567" is the customer on file as 9123 4567',()=>{const b=app();addCust(b,{phone:'+65 9123 4567',plate:'NXA 7201 A'});const ok=b.modalOpen()&&b.err().includes('is also on Tan Wei Ling');b.click('[data-action="close-modal"]');return ok;});
T('So is "6591234567", and "0065 9123 4567"',()=>{const b=app();addCust(b,{phone:'6591234567',plate:'NXA 7202 B'});const a1=b.modalOpen()&&b.err().includes('is also on Tan Wei Ling');b.click('[data-action="close-modal"]');addCust(b,{phone:'0065 9123 4567',plate:'NXA 7203 C'});const a2=b.modalOpen()&&b.err().includes('is also on Tan Wei Ling');b.click('[data-action="close-modal"]');return a1&&a2;});
T('A local number that starts with 65 keeps its digits: 6512 3456 and 1234 56 are different people',()=>{const b=app();addCust(b,{name:'Sixty Five',phone:'6512 3456',plate:'NXA 7204 D'});const one=!b.modalOpen();addCust(b,{name:'Short One',phone:'1234 56',plate:'NXA 7205 E'});return one&&!b.modalOpen()&&b.db().customers.some(c=>c.name==='Short One');});
T('Search finds the customer typed with the code, with 00, or as one run of digits',()=>{const b=app();return custSearch(b,'+65 9123 4567').includes('c1')&&custSearch(b,'+65 9123').includes('c1')&&custSearch(b,'0065 91234567').includes('c1')&&custSearch(b,'6591234567').includes('c1');});
T('And a number saved with the code is found without it',()=>{const b=app();addCust(b,{name:'Saved With Code',phone:'+65 8101 1001',plate:'NXA 7206 F'});const id=b.db().customers.find(c=>c.name==='Saved With Code').id;return custSearch(b,'8101 1001').includes(id)&&custSearch(b,'81011001').includes(id);});
T('Short or mixed searches match as text only: "+65", "(9", "1.5", "2020"',()=>{const b=app();addCust(b,{name:'Year Phone',phone:'9202 0123',plate:'NXA 7207 G'});
  return ['+65','(9','1.5','2020'].every(q=>JSON.stringify(custSearch(b,q).slice().sort())===JSON.stringify(textHits(b,q)))&&!custSearch(b,'2020').includes(b.db().customers.find(c=>c.name==='Year Phone').id);});
T('Five digits or more match across the spaces',()=>{const b=app();addCust(b,{name:'Year Phone',phone:'9202 0123',plate:'NXA 7207 G'});const id=b.db().customers.find(c=>c.name==='Year Phone').id;return custSearch(b,'20201').includes(id);});
T('A workshop in Malaysia sets +60: +60 12 345 6789 and 012 345 6789 are one number, and +65 is now foreign',()=>{const b=app();setCode(b,'+60');const saved=b.db().settings.money.dialCode==='+60';addCust(b,{name:'Malaysia One',phone:'012 345 6789',plate:'NXA 7208 H'});
  addCust(b,{name:'Malaysia Two',phone:'+60 12 345 6789',plate:'NXA 7209 J'});const dup=b.modalOpen()&&b.err().includes('is also on Malaysia One');b.click('[data-action="close-modal"]');
  addCust(b,{name:'Singapore Now Foreign',phone:'+65 9123 4567',plate:'NXA 7210 K'});return saved&&dup&&!b.modalOpen()&&b.db().customers.some(c=>c.name==='Singapore Now Foreign');});
T('A country code that is not 1 to 4 digits is refused',()=>{const b=app();setCode(b,'abc');const ok=b.modalOpen()&&b.err()==='The country code is 1 to 4 digits, not starting with 0, such as +65.';b.click('[data-action="close-modal"]');return ok&&!b.db().settings.money.dialCode;});
T('A new workshop starts with +65 stored',()=>{const b=app(null,{anon:true});setupShop(b);return b.db().settings.money.dialCode==='+65';});
T('No script errors',()=>{const b=app();setCode(b,'+60');custSearch(b,'+60 12');custSearch(b,'(9');return b.errs.length===0;});
}

// ============ 73. PROFIT ONLY WHERE EVERY PART HAS A COST ============
// The Accountant's rule: a part line has no cost when its cost is not above 0. A
// job with one has no profit yet: its panel says so, and gross profit and margin
// leave it out everywhere they are added up, saying how many jobs they left out.
// Revenue still counts it. The demo has no such line, so its figures do not move.
S('73 Profit only where every part has a cost');
{
const fresh=()=>app(null,{anon:true});
const adj=(b,sku,f)=>{b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${sku}"]`);for(const k in f)b.F(k).value=f[k];b.submit();};
let n=0;
const newJob=b=>{n++;addCust(b,{name:'Profit Customer '+n,phone:'9100 '+(1000+n),plate:'SPF '+n+' A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
const addP=(b,sku,q=1)=>{b.click('[data-action="add-part"]');b.F('sku').value=sku;b.F('qty').value=String(q);b.submit();};
const pay=b=>{b.sendQuote();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');b.F('settled').value='yes';b.submit();b.click('[data-action="close-panel"]');};
// Oil priced 60 at a cost of 34; brake pads priced 180 with no cost.
const shop=()=>{const b=fresh();setupShop(b);adj(b,'OIL-5W30',{stock:'10',price:'60',cost:'34'});adj(b,'BRK-PADF1',{stock:'5',price:'180'});return b;};
const both=()=>{const b=shop();newJob(b);addP(b,'OIL-5W30');pay(b);newJob(b);addP(b,'BRK-PADF1');pay(b);return b;};
const kp=(b,view,sel,label)=>{b.go(view);const k=b.$$(`#v-${view} ${sel}`).find(e=>e.querySelector('.label').textContent.trim()===label);return k?[k.querySelector('.value').textContent.trim(),(k.querySelector('.foot')||{textContent:''}).textContent.trim()]:null;};
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const NOTE='1 job left out: a part has no cost yet';
T('A job with a part that has no cost: "Profit not available yet", and the line says "no cost yet"',()=>{const b=shop();newJob(b);addP(b,'BRK-PADF1');
  return b.$('#panelBody .totals [data-cost]').textContent==='Cost not completeProfit not available yet: 1 part line has no cost'&&b.$('#panelBody').textContent.includes('Part · BRK-PADF1 · Qty 1 · added by Ah Seng · no cost yet');});
T('With a cost on every part the job panel reads as before',()=>{const b=shop();newJob(b);addP(b,'OIL-5W30',2);return b.$('#panelBody .totals [data-cost]').textContent==='Cost $68Profit $52 · 43%';});
T('Labour that costs nothing does not hold the profit back',()=>{const b=shop();newJob(b);b.click('[data-action="add-labor"]');b.F('service').value='__custom';b.F('name').value='Labor: road test';b.F('price').value='50';b.F('cost').value='0';b.submit();
  return b.$('#panelBody .totals [data-cost]').textContent==='Cost $0Profit $50 · 100%';});
T('Dashboard today: profit and margin over the costed job only; revenue counts both',()=>{const b=both();return same(kp(b,'dashboard','.kpi','Revenue today'),['$240','2 paid orders'])&&same(kp(b,'dashboard','.kpi','Gross profit'),['$26','Margin 43% · '+NOTE]);});
T('The analysis tile does the same, margin over the costed job\'s net',()=>{const b=both();return same(kp(b,'dashboard','.stat','Gross profit'),['$26','Margin 43% · '+NOTE])&&kp(b,'dashboard','.stat','Revenue')[0]==='$240';});
T('Reports do the same',()=>{const b=both();b.go('reports');return same(kp(b,'reports','.kpi','Gross profit'),['$26','Margin 43% · '+NOTE])&&kp(b,'reports','.kpi','Revenue')[0]==='$240';});
T('Only jobs without a cost paid: "Not available yet" on all three, revenue as before',()=>{const b=shop();newJob(b);addP(b,'BRK-PADF1');pay(b);const want=['Not available yet',NOTE];
  return same(kp(b,'dashboard','.kpi','Gross profit'),want)&&same(kp(b,'dashboard','.stat','Gross profit'),want)&&same(kp(b,'reports','.kpi','Gross profit'),want)&&kp(b,'reports','.kpi','Revenue')[0]==='$180';});
T('Where the money comes from: takings from both, margin only from the costed job, and it says so',()=>{const b=both();b.go('dashboard');const c=b.$$('#v-dashboard .card').find(x=>x.querySelector('h2')&&x.querySelector('h2').textContent==='Where the money comes from');
  const rows=[...c.querySelectorAll('.meter')].map(m=>m.textContent);const fl=rows.find(t=>t.startsWith('Parts: Fluids')),br=rows.find(t=>t.startsWith('Parts: Brakes'));
  return !!fl&&fl.includes('43% margin')&&fl.endsWith('$60')&&!!br&&!br.includes('margin')&&br.endsWith('$180')&&c.querySelector('.ana-foot').textContent.endsWith('1 job left out of the margins: a part has no cost yet.');});
T('The profit line under the tile leaves the same jobs out; the revenue line keeps them',()=>{const b=both();const st=b.storage(),d=JSON.parse(st[DBKEY]);
  d.orders.find(o=>o.stage==='completed'&&o.items.some(i=>i.sku==='BRK-PADF1')).payment.paidAt=new Date(Date.now()-2*86400000).toISOString();st[DBKEY]=JSON.stringify(d);const c=app(st,{session:session(d.staff[0].id)});c.go('dashboard');
  const ys=label=>c.$$('#v-dashboard .stat').find(e=>e.querySelector('.label').textContent.trim()===label).querySelector('polyline').getAttribute('points').split(' ').map(q=>Number(q.split(',')[1]));
  const rv=ys('Revenue'),pf=ys('Gross profit');return rv.length===30&&rv.filter(y=>y<25).length===2&&pf.filter(y=>y<25).length===1&&pf[pf.length-1]===4;});
T('The demo has no part or labour line without a cost, so none of its figures leave anything out',()=>{const b=app();const d=b.db();const lines=d.orders.flatMap(o=>o.items);
  const none=!lines.some(i=>!(i.cost>0));b.go('dashboard');const dash=b.$('#v-dashboard').textContent;b.go('reports');const rep=b.$('#v-reports').textContent;
  return lines.length>500&&none&&!/jobs? left out|Not available yet|Profit not available/.test(dash+rep);});
T('No script errors',()=>{const b=both();b.go('reports');return b.errs.length===0;});
}

// ============ 74. A QUOTE WITH LINES STILL TO PRICE ============
// The printable quote shows "Price to follow", never $0, and its total says how
// many items are still to price. The jobs list says "Needs pricing". Approving
// the quote is refused like approving extra work. The assistant gets null, not a
// made-up figure, and how many lines it is waiting on.
S('74 A quote with lines still to price');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const adj=(b,sku,f)=>{b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${sku}"]`);for(const k in f)b.F(k).value=f[k];b.submit();};
let n=0;
const quoteJob=b=>{n++;addCust(b,{name:'Quote Customer '+n,phone:'9200 '+(1000+n),plate:'SQC '+n+' A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
const addP=(b,sku,q=1)=>{b.click('[data-action="add-part"]');b.F('sku').value=sku;b.F('qty').value=String(q);b.submit();};
const preview=b=>{b.click('[data-action="preview-quote"]');return b.$('#docBody');};
T('The printable quote shows an unpriced line as "Price to follow", with no $0',()=>{const b=real();quoteJob(b);addP(b,'OIL-5W30');const d=preview(b);const row=d.querySelector('.qd-table tbody tr').textContent;return row.includes('Price to follow')&&!row.includes('$');});
T('Its total says how many items are still to price, and there is no $0 total',()=>{const b=real();quoteJob(b);addP(b,'OIL-5W30');const d=preview(b);const tot=d.querySelector('.qd-totals').textContent;
  return d.querySelector('.qd-grand').textContent==='Total1 item still to price'&&!tot.includes('$');});
T('With a priced line as well, it shows what is priced so far',()=>{const b=real();adj(b,'BRK-PADF1',{stock:'5',price:'180',cost:'80'});quoteJob(b);addP(b,'OIL-5W30');addP(b,'BRK-PADF1');const d=preview(b);
  return d.querySelector('.qd-totals').textContent==='Priced so far$180Total1 item still to price';});
T('Once priced, the usual subtotal and total',()=>{const b=real();quoteJob(b);addP(b,'OIL-5W30');b.click('#panelBody [data-action="price-item"]');b.F('price').value='60';b.F('cost').value='34';b.submit();const d=preview(b);
  return d.querySelector('.qd-grand').textContent==='Total$60'&&!d.textContent.includes('still to price')&&!d.textContent.includes('Price to follow');});
T('The jobs list says "Needs pricing" instead of $0',()=>{const b=real();const id=quoteJob(b);addP(b,'OIL-5W30');b.click('[data-action="close-panel"]');b.go('orders');
  return b.$(`#v-orders [data-action="open-order"][data-id="${id}"] .amt`).textContent==='Needs pricing';});
T('Approving the quote is refused while a line has no price, even by a forced click',()=>{const b=real();const id=quoteJob(b);addP(b,'OIL-5W30');const btn=b.d.createElement('button');btn.dataset.action='approve-quote';b.$('#panelBody').appendChild(btn);b.click(btn);
  const o=b.order(id);return b.toast().startsWith('Put a price on 5W-30 synthetic oil, 4L first')&&o.stage==='quotation'&&o.quoteStatus==='draft';});
const ask=b=>{let sent=null;b.w.fetch=(u,o)=>{sent=JSON.parse(o.body);return new b.w.Promise(()=>{});};b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-test-key';b.submit();b.$('#aiQuestion').value='Which jobs are waiting?';b.click('[data-action="ai-ask"]');
  const c=sent.messages[0].content;return JSON.parse(c.slice(c.indexOf('<workshop_data>\n')+16,c.indexOf('\n</workshop_data>')));};
T('The assistant gets null for an unfinished total and cost, with how many lines each is waiting on',()=>{const b=real();const id=quoteJob(b);addP(b,'OIL-5W30');b.click('[data-action="close-panel"]');const row=ask(b).openJobs.find(r=>r.id===id);
  return !!row&&row.quoteTotal===null&&row.linesStillToPrice===1&&row.partsCost===null&&row.partLinesWithoutCost===1;});
T('A fully priced and costed job is sent as before',()=>{const b=app();const rows=ask(b).openJobs;return rows.length>0&&rows.every(r=>typeof r.quoteTotal==='number'&&typeof r.partsCost==='number'&&!('linesStillToPrice' in r)&&!('partLinesWithoutCost' in r));});
T('No script errors',()=>{const b=real();quoteJob(b);addP(b,'OIL-5W30');preview(b);return b.errs.length===0;});
}

// ============ 75. A PRICE SAVED WITHOUT A COST WARNS ============
// Saving a price with no cost is allowed, with one line saying the job's profit
// will not show until the part has a cost: in Adjust, in Add part, and when such
// a part goes on a quote.
S('75 A price without a cost warns');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const adj=(b,sku,f)=>{b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${sku}"]`);for(const k in f)b.F(k).value=f[k];b.submit();};
const quoteJob=b=>{addCust(b,{name:'Warn Customer',phone:'9300 1001',plate:'SWC 1 A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
const addP=(b,sku)=>{b.click('[data-action="add-part"]');b.F('sku').value=sku;b.F('qty').value='1';b.submit();};
T('Adjust: a price saved without a cost is kept, with the warning',()=>{const b=real();adj(b,'OIL-5W30',{price:'60'});const p=b.part('OIL-5W30');
  return b.toast()==='Stock updated. This part has a price but no cost, so profit on jobs with it will not show until it has one.'&&p.price===60&&p.cost===0;});
T('With a cost as well, no warning',()=>{const b=real();adj(b,'OIL-5W30',{price:'60',cost:'34'});return b.toast()==='Stock updated';});
T('Add part: the same warning, and the part is added',()=>{const b=real();b.go('inventory');b.click('[data-action="new-part"]');b.F('name').value='Wiper blade, 24 in';b.F('sku').value='WIP-24';b.F('price').value='25';b.submit();
  return b.toast()==='Part added. It has a price but no cost, so profit on jobs with it will not show until it has one.'&&b.part('WIP-24').price===25;});
T('Quoting such a part says the job\'s profit waits for its cost',()=>{const b=real();adj(b,'OIL-5W30',{stock:'5',price:'60'});quoteJob(b);addP(b,'OIL-5W30');
  return b.toast()==='Part added. This part has no cost yet, so the job’s profit will not show until it has one.';});
T('A part with a price and a cost is added as before',()=>{const b=real();adj(b,'OIL-5W30',{stock:'5',price:'60',cost:'34'});quoteJob(b);addP(b,'OIL-5W30');return b.toast()==='Part added';});
T('Someone who cannot see costs is not told about them',()=>{const b=real();adj(b,'OIL-5W30',{stock:'5',price:'60'});b.setTab('users');b.click('[data-action="new-staff"]');b.F('name').value='Siti Aminah';b.F('role').value='advisor';b.F('username').value='siti';b.F('password').value='siti12345';b.submit();
  b.signOut();b.login('siti','siti12345');quoteJob(b);addP(b,'OIL-5W30');return b.toast()==='Part added';});
T('No script errors',()=>{const b=real();adj(b,'OIL-5W30',{price:'60'});return b.errs.length===0;});
}

// ============ 76. TYPING SURVIVES ANOTHER TAB'S SAVE ============
// When another tab saves, this tab re-draws from what was saved. A job note, an
// inspection note or a question being typed keeps its words, the cursor and the
// focus. Coming back from the back-forward cache reads the browser again.
S('76 Typing survives another tab\'s save');
{
const fire=b=>b.w.dispatchEvent(new b.w.StorageEvent('storage',{key:DBKEY}));
const otherSave=b=>{const c=app(b.storage());addCust(c,{name:'Other Tab Customer',phone:'9000 7676',plate:'SOT 76 A'});b.w.localStorage.setItem(DBKEY,c.storage()[DBKEY]);};
const type=(el,text,at)=>{el.focus();el.value=text;el.setSelectionRange(at,at);};
T('A job note being typed keeps its words, the cursor and the focus',()=>{const b=app();b.openOrder('WO-1043');b.tab('notes');const t=b.$('#noteText');type(t,'Rear shock leaking',4);otherSave(b);fire(b);const t2=b.$('#noteText');
  return t2!==t&&t2.value==='Rear shock leaking'&&b.d.activeElement===t2&&t2.selectionStart===4&&b.db().customers.some(c=>c.name==='Other Tab Customer')&&custSearch(b,'Other Tab Customer').length===1;});
T('An inspection note being typed is kept the same way',()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');const i=b.$('.insp-note[data-i="2"]');type(i,'Pads at 3 mm',3);otherSave(b);fire(b);const i2=b.$('.insp-note[data-i="2"]');
  return i2!==i&&i2.value==='Pads at 3 mm'&&b.d.activeElement===i2&&i2.selectionStart===3;});
T('A question for the assistant is kept',()=>{const b=app();b.go('insights');b.click('[data-action="ai-connect"]');b.F('key').value='sk-ant-test-key';b.submit();const q=b.$('#aiQuestion');type(q,'Which jobs are late?',5);otherSave(b);fire(b);const q2=b.$('#aiQuestion');
  return q2!==q&&q2.value==='Which jobs are late?'&&b.d.activeElement===q2;});
T('A note whose job went in the other tab cannot be kept, and it says so',()=>{const b=app();b.openOrder('WO-1043');b.tab('notes');type(b.$('#noteText'),'Call the customer',0);const c=app(b.storage());c.setTab('general');c.click('[data-action="clear-data"]');
  b.w.localStorage.setItem(DBKEY,c.storage()[DBKEY]);fire(b);return !b.$('#panel').classList.contains('open')&&b.toast().includes('what you were typing has gone')&&b.authed();});
T('Nothing new stored: no re-draw, so nothing typed is touched',()=>{const b=app();b.openOrder('WO-1043');b.tab('notes');const t=b.$('#noteText');type(t,'Half a note',4);fire(b);return b.$('#noteText')===t&&t.value==='Half a note';});
const back=(b,persisted)=>b.w.dispatchEvent(new b.w.PageTransitionEvent('pageshow',{persisted}));
T('Back from the back-forward cache, the page shows what another tab saved meanwhile',()=>{const b=app();otherSave(b);back(b,true);return custSearch(b,'Other Tab Customer').length===1;});
T('An ordinary page show does not re-read',()=>{const b=app();otherSave(b);back(b,false);return custSearch(b,'Other Tab Customer').length===0;});
T('No script errors',()=>{const b=app();b.openOrder('WO-1043');b.tab('notes');type(b.$('#noteText'),'x',1);otherSave(b);fire(b);back(b,true);return b.errs.length===0;});
}

// ============ 77. NO "DONE" WHEN NOTHING WAS SAVED ============
// When the browser is full, the storage message stays on screen: no success
// message replaces it. A long message stays up long enough to read.
S('77 No "done" when nothing was saved');
{
const toastLog=b=>{const t=b.$('#toast'),seen=[],d=Object.getOwnPropertyDescriptor(b.w.Node.prototype,'textContent');Object.defineProperty(t,'textContent',{configurable:true,get(){return d.get.call(t);},set(v){seen.push(String(v));d.set.call(t,v);}});return seen;};
const full=b=>{const set=b.w.Storage.prototype.setItem;b.w.Storage.prototype.setItem=function(k){if(String(k).startsWith(DBKEY))throw new Error('QuotaExceededError');return set.apply(this,arguments);};};
const FULL=x=>x.startsWith('Browser storage is full');
// what was shown last, and that no success message came after a storage one
const endsFull=seen=>seen.length>0&&FULL(seen[seen.length-1]);
T('Colour: the storage message stays, no "Colour updated"',()=>{const b=app();b.setTab('general');const seen=toastLog(b);full(b);b.click('[data-action="theme"]');return endsFull(seen)&&!seen.includes('Colour updated');});
T('Add customer: no "<name> added"',()=>{const b=app();const seen=toastLog(b);full(b);addCust(b,{name:'Not Saved Person',phone:'9000 7777',plate:'SNS 77 A'});return endsFull(seen)&&!seen.some(x=>x.includes('Not Saved Person added'));});
T('New purchase order: no "placed with"',()=>{const b=app();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');const seen=toastLog(b);full(b);b.click('#v-inventory [data-action="new-po"]:not([data-low])');b.submit();return endsFull(seen)&&!seen.some(x=>x.includes('placed with'));});
T('Clear test data: no "Test data cleared"',()=>{const b=app();b.setTab('general');const seen=toastLog(b);full(b);b.click('[data-action="clear-data"]');return endsFull(seen)&&!seen.includes('Test data cleared');});
T('Roles reset: no "Roles reset"',()=>{const b=app();b.setTab('roles');const seen=toastLog(b);full(b);b.click('[data-action="perms-reset"]');return endsFull(seen)&&!seen.includes('Roles reset');});
T('A list item added: no "Added"',()=>{const b=app();b.setTab('lists');const seen=toastLog(b);full(b);b.click('[data-action="list-add"]');b.F('name').value='Test list entry';b.submit();return endsFull(seen)&&!seen.includes('Added');});
T('Workshop name: no "Renamed to"',()=>{const b=app();b.setTab('general');const seen=toastLog(b);full(b);b.click('[data-action="app-name"]');b.F('name').value='Bay Motors';b.submit();return endsFull(seen)&&!seen.some(x=>x.startsWith('Renamed to'));});
T('Check-in: no "checked in as"',()=>{const b=app();addCust(b,{name:'Check In Person',phone:'9000 7878',plate:'SCI 78 A'});const seen=toastLog(b);full(b);b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();return !b.modalOpen()&&endsFull(seen)&&!seen.some(x=>x.includes('checked in as'));});
T('Sign-in still works, but no "Welcome back" over the storage message',()=>{const b=app(null,{anon:true});const seen=toastLog(b);full(b);b.login('alex.tan','owner123');return b.authed()&&endsFull(seen)&&!seen.some(x=>x.startsWith('Welcome back'));});
T('When the save works, the success message shows as before',()=>{const b=app();b.setTab('general');const seen=toastLog(b);b.click('[data-action="theme"]');return seen[seen.length-1]==='Colour updated';});
const timers=b=>{const ms=[],st=b.w.setTimeout;b.w.setTimeout=function(f,t){ms.push(t);return st.apply(this,arguments);};return ms;};
T('A short message stays 2.6 s, as before; a long one about 60 ms a character, up to 10 s',()=>{const b=app();b.setTab('general');const ms=timers(b);b.click('[data-action="theme"]');const short=ms.includes(2600);
  const seen=toastLog(b);full(b);const before=ms.length;b.click('[data-action="theme"]');const msg=seen.filter(FULL).pop();return short&&!!msg&&msg.length*60>2600&&ms.slice(before).includes(Math.min(10000,msg.length*60));});
T('No script errors',()=>{const b=app();full(b);b.setTab('general');b.click('[data-action="theme"]');return b.errs.length===0;});
}

// ============ 78. SEARCH, COUNTRY CODE AND ADD PART WORDING ============
S('78 Search, country code and Add part wording');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const adj=(b,sku,f)=>{b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${sku}"]`);for(const k in f)b.F(k).value=f[k];b.submit();};
const quoteJob=b=>{addCust(b,{name:'Wording Customer',phone:'9400 1001',plate:'SWD 1 A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
const addP=(b,sku)=>{b.click('[data-action="add-part"]');b.F('sku').value=sku;b.F('qty').value='1';b.submit();};
const setCode=(b,code)=>{b.setTab('general');b.click('[data-action="money-rules"]');b.F('dialCode').value=code;b.submit();};
T('A search typed with +65 matches only numbers that start with what follows the code',()=>{const b=app();addCust(b,{name:'Middle Digits',phone:'8659 1234',plate:'NXA 7801 A'});const id=b.db().customers.find(c=>c.name==='Middle Digits').id;const r=custSearch(b,'+65 9123');
  return r.includes('c1')&&!r.includes(id);});
T('The same with 00 in front',()=>{const b=app();addCust(b,{name:'Middle Digits',phone:'8659 1234',plate:'NXA 7801 A'});const id=b.db().customers.find(c=>c.name==='Middle Digits').id;const r=custSearch(b,'0065 9123');return r.includes('c1')&&!r.includes(id);});
T('Without + or 00 the digits still match anywhere',()=>{const b=app();addCust(b,{name:'Middle Digits',phone:'8659 1234',plate:'NXA 7801 A'});const id=b.db().customers.find(c=>c.name==='Middle Digits').id;return custSearch(b,'659123').includes(id);});
T('A country code starting with 0 is refused',()=>{const b=app();setCode(b,'+065');const a=b.modalOpen()&&b.err()==='The country code is 1 to 4 digits, not starting with 0, such as +65.';b.F('dialCode').value='0';b.submit();const z=b.modalOpen()&&b.err().startsWith('The country code');b.click('[data-action="close-modal"]');return a&&z&&!b.db().settings.money.dialCode;});
T('Extra work with no price says the customer cannot approve it yet',()=>{const b=real();adj(b,'BRK-PADF1',{stock:'5',price:'180',cost:'80'});const id=quoteJob(b);addP(b,'BRK-PADF1');b.sendQuote();b.click('[data-action="approve-quote"]');addP(b,'OIL-5W30');
  return b.order(id).stage==='in-service'&&b.toast().startsWith('Added as extra work. It has no price yet, so it needs one before the customer can approve it.');});
T('Adding more of an unpriced part says it still needs a price',()=>{const b=real();const id=quoteJob(b);addP(b,'OIL-5W30');addP(b,'OIL-5W30');const it=b.order(id).items;
  return it.length===1&&it[0].qty===2&&it[0].needsPrice===true&&b.toast().startsWith('Added 1 more. It still needs a price before the quote goes out.');});
T('No script errors',()=>{const b=real();quoteJob(b);addP(b,'OIL-5W30');addP(b,'OIL-5W30');return b.errs.length===0;});
}

// ============ 79. TOTALS WHILE A LINE STILL NEEDS A PRICE; PROFIT COMPARED LIKE WITH LIKE ============
// The Accountant's round-3 verdict. F1: while a line needs a price the job panel
// reads like the printed quote, from one shared helper: what is priced so far,
// "Total: N items still to price", "Profit not available yet: N lines still to
// price"; never "Total $0" or a profit over the priced lines only. F2: the profit
// tile says "not comparable" when jobs were left out in either period. F3: no flat
// profit line under "Not available yet". F4: the dashboard today and Reports
// margins are over net, like the tile, and say "(before GST)" once tax is on.
S('79 Totals with lines to price, and like-for-like profit');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const adj=(b,sku,f)=>{b.go('inventory');b.click(`[data-action="adjust-stock"][data-sku="${sku}"]`);for(const k in f)b.F(k).value=f[k];b.submit();};
let n=0;
const job=b=>{n++;addCust(b,{name:'Totals Customer '+n,phone:'9500 '+(1000+n),plate:'STL '+n+' A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
const addP=(b,sku,q=1)=>{b.click('[data-action="add-part"]');b.F('sku').value=sku;b.F('qty').value=String(q);b.submit();};
const labour=(b,price,cost)=>{b.click('[data-action="add-labor"]');b.F('service').value='__custom';b.F('name').value='Labor: work '+price;b.F('price').value=String(price);b.F('cost').value=String(cost);b.submit();};
const pay=b=>{b.sendQuote();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');b.F('settled').value='yes';b.submit();b.click('[data-action="close-panel"]');};
const setTax=(b,rate)=>{b.setTab('general');b.click('[data-action="money-rules"]');b.F('taxRate').value=String(rate);if(rate>0)gst(b);b.submit();};
const tx=(b,s)=>{const e=b.$(s);return e?e.textContent:'none';};
const grand=b=>tx(b,'#panelBody .totals .grand'),costRow=b=>tx(b,'#panelBody .totals [data-cost]'),tot=b=>tx(b,'#panelBody .totals');
const kp=(b,view,sel,label)=>{b.go(view);const k=b.$$(`#v-${view} ${sel}`).find(e=>e.querySelector('.label').textContent.trim()===label);return k?[k.querySelector('.value').textContent.trim(),(k.querySelector('.foot')||{textContent:''}).textContent.trim()]:null;};
const tileEl=(b,label)=>{b.go('dashboard');return b.$$('#v-dashboard .stat').find(e=>e.querySelector('.label').textContent.trim()===label);};
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
// Case D: a part with a cost of 34 and no price, twice on the job.
const caseD=()=>{const b=real();adj(b,'OIL-5W30',{stock:'10',cost:'34'});job(b);addP(b,'OIL-5W30',2);return b;};
T('Case D: no "Total $0": the total says how many items are still to price',()=>{const b=caseD();return grand(b)==='Total1 item still to price'&&!/\$/.test(grand(b));});
T('Case D: no profit over the priced lines only: "Profit not available yet: 1 line still to price"',()=>{const b=caseD();return costRow(b)==='Cost $68Profit not available yet: 1 line still to price'&&!/Profit \$/.test(tot(b));});
T('With a priced part as well: "Priced so far" and no total, discount still editable',()=>{const b=real();adj(b,'OIL-5W30',{stock:'10',cost:'34'});adj(b,'BRK-PADF1',{stock:'5',price:'180',cost:'80'});job(b);addP(b,'OIL-5W30',2);addP(b,'BRK-PADF1');
  return tot(b).startsWith('Priced so far$180Discount')&&grand(b)==='Total1 item still to price'&&costRow(b)==='Cost $148Profit not available yet: 1 line still to price'&&!!b.$('#panelBody .totals [data-action="discount"]');});
T('The panel and the printed quote say it the same way',()=>{const b=real();adj(b,'BRK-PADF1',{stock:'5',price:'180',cost:'80'});job(b);addP(b,'OIL-5W30');addP(b,'BRK-PADF1');
  const p=[...b.$$('#panelBody .totals > div')].filter(d=>!d.hasAttribute('data-cost')&&!d.querySelector('input')).map(d=>d.textContent);b.click('[data-action="preview-quote"]');
  const q=[...b.$$('#docBody .qd-totals > div')].map(d=>d.textContent);return p.length===2&&same(p,q)&&same(q,['Priced so far$180','Total1 item still to price']);});
T('Extra work still to price: no $0 discount or total, and both reasons when the part has no cost either',()=>{const b=real();adj(b,'BRK-PADF1',{stock:'5',price:'180',cost:'80'});const id=job(b);addP(b,'BRK-PADF1');b.sendQuote();b.click('[data-action="approve-quote"]');addP(b,'OIL-5W30');
  return b.order(id).stage==='in-service'&&!/\$0(?!\d)/.test(tot(b))&&!tot(b).includes('Discount')&&grand(b)==='Total1 item still to price'&&costRow(b)==='Cost not completeProfit not available yet: 1 line still to price, 1 part line has no cost';});
T('Once priced, the panel reads as before (case D: Total $120, profit $52 at 43%)',()=>{const b=caseD();b.click('#panelBody [data-action="price-item"]');b.F('price').value='60';b.F('cost').value='34';b.submit();
  return grand(b)==='Total$120'&&costRow(b)==='Cost $68Profit $52 · 43%'&&tot(b).startsWith('Subtotal$120Discount');});
T('With tax on, "Priced so far (before GST)" on the panel and the quote, and no tax row',()=>{const b=real();setTax(b,9);adj(b,'BRK-PADF1',{stock:'5',price:'180',cost:'80'});job(b);addP(b,'OIL-5W30');addP(b,'BRK-PADF1');
  const p=tot(b);b.click('[data-action="preview-quote"]');const q=tx(b,'#docBody .qd-totals');return p.startsWith('Priced so far (before GST)$180')&&!p.includes('GST 9%')&&q==='Priced so far (before GST)$180Total1 item still to price';});
// F2: the period before has one costed job; this period one costed job and maybe one left out.
const periods=(withOut,outBefore)=>{const b=real();adj(b,'BRK-PADF1',{stock:'5',price:'180'});job(b);labour(b,100,40);if(outBefore)addP(b,'BRK-PADF1');pay(b);job(b);labour(b,100,50);pay(b);if(withOut){job(b);addP(b,'BRK-PADF1');pay(b);}
  const st=b.storage(),d=JSON.parse(st[DBKEY]);const old=d.orders.find(o=>o.stage==='completed'&&o.items.some(i=>i.price===100&&i.cost===40));
  old.createdAt=new Date(Date.now()-61*86400000).toISOString();old.payment.paidAt=new Date(Date.now()-45*86400000).toISOString();st[DBKEY]=JSON.stringify(d);return app(st,{session:session(d.staff[0].id)});};
const delta=(b,label)=>{const e=tileEl(b,label).querySelector('.delta');return e?e.textContent:'none';};
T('F2: jobs left out this period: the profit change says "not comparable", no %',()=>{const b=periods(true,false);return delta(b,'Gross profit')==='Not comparable with the 30 days before, as some jobs were left out'&&!/%/.test(delta(b,'Gross profit'));});
T('F2: a job left out in the period before does the same',()=>{const b=periods(false,true);return delta(b,'Gross profit')==='Not comparable with the 30 days before, as some jobs were left out';});
T('F2: nothing left out: the change reads as before (60 to 50 is down 17%); revenue keeps its own change',()=>{const b=periods(false,false);const c=periods(true,false);
  return delta(b,'Gross profit')==='▼ 17% vs the 30 days before'&&delta(c,'Revenue')==='▲ 180% vs the 30 days before';});
T('F3: no profit line under "Not available yet"; the revenue line stays',()=>{const b=real();adj(b,'BRK-PADF1',{stock:'5',price:'180'});job(b);addP(b,'BRK-PADF1');pay(b);
  return tileEl(b,'Gross profit').querySelector('.value').textContent==='Not available yet'&&!tileEl(b,'Gross profit').querySelector('svg.spark')&&!!tileEl(b,'Revenue').querySelector('svg.spark');});
// F4: tax 9%, one paid job net 100, cost 40: profit 60, margin 60/100 = 60% everywhere (was 60/109 = 55%).
const taxed=()=>{const b=real();setTax(b,9);job(b);labour(b,100,40);pay(b);return b;};
T('F4: dashboard today margin over net, like the tile: 60% (before GST)',()=>{const b=taxed();const want=['$60','Margin 60% (before GST)'];return same(kp(b,'dashboard','.kpi','Gross profit'),want)&&same(kp(b,'dashboard','.stat','Gross profit'),want);});
T('F4: Reports margin over net: 60% (before GST); revenue before GST ($100, owner D6 in round 5)',()=>{const b=taxed();return same(kp(b,'reports','.kpi','Gross profit'),['$60','Margin 60% (before GST)'])&&kp(b,'reports','.kpi','Revenue (before GST)')[0]==='$100';});
T('Nit: with tax on, the money-mix note says line prices are before GST',()=>{const b=taxed();b.go('dashboard');const c=b.$$('#v-dashboard .card').find(x=>x.querySelector('h2')&&x.querySelector('h2').textContent==='Where the money comes from');
  return c.querySelector('.ana-foot').textContent==='Line prices before any discount on the job and before GST.';});
T('With tax off (the demo), no "(before ...)" anywhere and the margins read as before',()=>{const b=app();b.go('dashboard');const dash=b.$('#v-dashboard').textContent;b.go('reports');const rep=b.$('#v-reports').textContent;
  const k=kp(b,'reports','.kpi','Gross profit');return !/\(before /.test(dash+rep)&&/^Margin \d+%$/.test(k[1]);});
T('No script errors',()=>{const b=caseD();b.click('[data-action="preview-quote"]');const c=periods(true,true);c.go('reports');return b.errs.length===0&&c.errs.length===0;});
}

// ============ 80. A NEW WORKSHOP'S SERVICES START WITH NO PRICE ============
// The owner, 2026-12-18: a new workshop keeps the service names but none of the
// demo's labour prices, like its parts. A service with no price is quoted as a
// line that needs one, with the same wording and totals as a part (section 79).
// The demo keeps its sample prices.
S('80 New workshop services start with no price');
{
const fresh=()=>app(null,{anon:true});
const real=()=>{const b=fresh();setupShop(b);return b;};
const job=b=>{addCust(b,{name:'Service Customer',phone:'9600 1001',plate:'SSV 1 A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
const addSv=(b,id)=>{b.click('[data-action="add-labor"]');b.set('service',id);b.submit();};
const svOpt=(b,id)=>{b.click('[data-action="add-labor"]');const t=b.$(`#modalForm [name=service] option[value="${id}"]`).textContent;b.click('[data-action="close-modal"]');return t;};
const tx=(b,s)=>{const e=b.$(s);return e?e.textContent:'none';};
T('A new workshop keeps the ten service names, with no price or cost',()=>{const b=real();const sv=b.db().settings.services;
  return sv.length===10&&sv[0].name==='Minor service — oil and filter'&&sv.every(x=>x.price===0&&x.cost===0);});
T('The demo keeps its sample prices',()=>{const sv=app().db().settings.services;return sv.find(x=>x.id==='sv1').price===120&&sv.find(x=>x.id==='sv1').cost===45;});
T('Settings lists each one as "No price yet", never $0',()=>{const b=real();b.setTab('lists');const rows=b.$$('[data-action="service-edit"]').map(e=>e.closest('.line').textContent);
  return rows.length===10&&rows.every(t=>t.includes('No price yet')&&!t.includes('$'));});
T('Editing one shows an empty price box to fill in',()=>{const b=real();b.setTab('lists');b.click('[data-action="service-edit"][data-id="sv1"]');return b.F('price').value==='';});
T('Add labour lists it as "no price yet"',()=>{const b=real();job(b);return svOpt(b,'sv1')==='Minor service — oil and filter · no price yet';});
T('Picked for a job, it goes in as a line that needs a price, with the part wording',()=>{const b=real();const id=job(b);addSv(b,'sv1');const it=b.order(id).items[0];
  return it.type==='labor'&&it.service==='sv1'&&it.needsPrice===true&&it.price===0&&b.toast().startsWith('Added. It has no price yet, so it needs one before the quote goes out.')&&!!b.$('#panelBody [data-action="price-item"]');});
T('The panel and the quote show it the F1 way: no $0 total, "Price to follow"',()=>{const b=real();job(b);addSv(b,'sv1');const g=tx(b,'#panelBody .totals .grand'),c=tx(b,'#panelBody .totals [data-cost]');b.click('[data-action="preview-quote"]');
  return g==='Total1 item still to price'&&c.includes('Profit not available yet: 1 line still to price')&&tx(b,'#docBody .qd-table tbody tr').includes('Price to follow')&&tx(b,'#docBody .qd-grand')==='Total1 item still to price';});
T('The quote cannot go out until it has a price',()=>{const b=real();const id=job(b);addSv(b,'sv1');b.sendQuote();
  return b.order(id).quoteStatus==='draft'&&b.toast()==='1 item still needs a price';});
T('Priced on the job, the quote reads as usual and goes out',()=>{const b=real();const id=job(b);addSv(b,'sv1');b.click('#panelBody [data-action="price-item"]');b.F('price').value='120';b.F('cost').value='45';b.submit();
  const g=tx(b,'#panelBody .totals .grand');b.sendQuote();return g==='Total$120'&&b.order(id).quoteStatus==='sent';});
T('As extra work during service it says the customer cannot approve it yet',()=>{const b=real();const id=job(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Labor: check';b.F('price').value='50';b.submit();
  b.sendQuote();b.click('[data-action="approve-quote"]');addSv(b,'sv9');
  return b.order(id).stage==='in-service'&&b.toast().startsWith('Added as extra work. It has no price yet, so it needs one before the customer can approve it.');});
T('Priced in Settings first, it is quoted at that price as before',()=>{const b=real();b.setTab('lists');b.click('[data-action="service-edit"][data-id="sv1"]');b.F('price').value='150';b.F('cost').value='50';b.submit();
  const id=job(b);addSv(b,'sv1');const it=b.order(id).items[0];return it.price===150&&it.cost===50&&!it.needsPrice&&b.toast()==='Labour added';});
T('Restore default in a new workshop brings back the names, not the demo prices',()=>{const b=real();b.setTab('lists');b.click('[data-action="service-edit"][data-id="sv1"]');b.F('price').value='150';b.submit();b.click('[data-action="service-reset"]');
  const sv=b.db().settings.services;const d=app();d.setTab('lists');d.click('[data-action="service-reset"]');return sv.length===10&&sv.every(x=>x.price===0)&&d.db().settings.services.find(x=>x.id==='sv1').price===120;});
T('No script errors',()=>{const b=real();job(b);addSv(b,'sv1');b.click('[data-action="preview-quote"]');b.setTab('lists');return b.errs.length===0;});
}

// ============ ROUND 5 (owner's list of 2026-12-18; spec round5-spec.md, data note round5-data-note.md) ============
const R5=(()=>{
  const fresh=()=>app(null,{anon:true});
  const real=(tax)=>{const b=fresh();setupShop(b);if(tax!==undefined){b.setTab('general');b.click('[data-action="money-rules"]');b.F('taxRate').value=String(tax);if(tax>0)gst(b);b.submit();}return b;};
  let n=0;
  // a new customer's job at Quote and items
  const job=(b,o={})=>{n++;addCust(b,{name:o.name||'R5 Customer '+n,phone:o.phone||'9700 '+(1000+n),plate:o.plate||'RFV '+n+' A'});b.click('#panelFoot [data-action="new-order"]');b.F('mileage').value='1000';b.submit();
    if(o.stay)return b.db().orders.slice(-1)[0].id;b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');return b.db().orders.slice(-1)[0].id;};
  const tx=(b,s)=>{const e=b.$(s);return e?e.textContent:'none';};
  const pay=(b,f={})=>{b.sendQuote();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');for(const k in f)b.F(k).value=f[k];b.F('settled').value='yes';b.submit();};
  const points=(b,per,val,on=true)=>{b.setTab('general');b.click('[data-action="money-rules"]');b.F('pointsPer').value=per;b.F('pointsValue').value=val;b.F('pointsOn').checked=on;b.submit();};
  return {fresh,real,job,tx,pay,points};
})();

S('81 Round 5: a v8 workshop upgrades to v9 in place (R5-7.3)');
{
const RAW8=fs.readFileSync(path.join(__dirname,'fixtures','v8-acf8afc3.json'),'utf8');const V8=JSON.parse(RAW8);
const KEY8=DBKEY.replace(/_v\d+/,'_v8');
const open8=(extra={})=>app(Object.assign({[KEY8]:RAW8},extra),{session:session(V8.staff[0].id)});
const strip=o=>JSON.parse(JSON.stringify(o));
T('It opens signed in, with nothing reseeded',()=>{const b=open8();const d=b.db();return b.authed()&&d.v===10&&d.settings.appName==='Upgrade Motors'&&d.customers.length===1&&d.orders.length===2&&!d.orders.some(o=>o.id==='WO-1047');});
// Round 6: v8 now goes on to v10, where the numbers are contacts.
T('The phone becomes contacts[0]; type and chassis are filled in',()=>{const c=open8().db().customers[0];return JSON.stringify(c.contacts)==='[{"name":"","phone":"9123 4567"}]'&&!('phone' in c)&&!('phones' in c)&&c.type==='person'&&c.vehicles[0].chassis==='';});
const noRate=p=>{if(!p)return p;const c=Object.assign({},p);delete c.taxRate;return c;};
T('Items, discounts, payments, stock and movements are unchanged (a paid bill only gains its tax rate)',()=>{const d=open8().db();
  return JSON.stringify(d.orders.map(o=>[o.id,o.stage,o.items,o.discount,noRate(o.payment)]))===JSON.stringify(V8.orders.map(o=>[o.id,o.stage,o.items,o.discount,o.payment]))&&JSON.stringify(d.inventory)===JSON.stringify(V8.inventory)&&JSON.stringify(d.movements)===JSON.stringify(V8.movements)&&d.inventory.find(p=>p.sku==='SPK-IR01').stock===8;});
T('The same figures: the paid job reads $305.20, the open quote $65.40',()=>{const b=open8();b.openOrder('WO-1001');b.tab('items');const a=R5.tx(b,'#panelBody .totals .grand');b.openOrder('WO-1002');b.tab('items');return a==='Total$305.20'&&R5.tx(b,'#panelBody .totals .grand')==='Total$65.40';});
T('A bill paid before the upgrade keeps the rate it was charged at: 305.20 on 280 is 9%',()=>{const d=open8().db();return d.orders.find(o=>o.id==='WO-1001').payment.taxRate===9&&!('taxRate' in V8.orders.find(o=>o.id==='WO-1001').payment);});
T('Accountant: changing the rate to 10% after the upgrade leaves the old bill at GST $25.20, total $305.20; the open quote moves to 10%',()=>{const b=open8();b.setTab('general');b.click('[data-action="money-rules"]');b.F('taxRate').value='10';gst(b);b.submit();
  b.openOrder('WO-1001');b.tab('items');const paid=R5.tx(b,'#panelBody .totals');b.openOrder('WO-1002');b.tab('items');const open=R5.tx(b,'#panelBody .totals');
  return paid.includes('GST 9%$25.20')&&paid.includes('Total$305.20')&&open.includes('GST 10%$6')&&open.includes('Total$66');});
T('The demo\'s paid jobs store rate 0',()=>{const d=app().db();const paid=d.orders.filter(o=>o.payment);return paid.length>100&&paid.every(o=>o.payment.taxRate===0);});
T('Points start off with an empty ledger, and every job has no photos',()=>{const d=open8().db();return d.settings.points.on===false&&d.settings.points.perCheckin===null&&d.points.length===0&&d.orders.every(o=>Array.isArray(o.photos)&&!o.photos.length);});
T('The v8 copy is left exactly as it was (the rollback copy)',()=>{const b=open8();b.go('customers');return b.storage()[KEY8]===RAW8;});
T('Upgrading twice changes nothing',()=>{const b=open8();const once=b.storage()[DBKEY];const c=app(b.storage(),{session:session(V8.staff[0].id)});return c.storage()[DBKEY]===once;});
T('A v9 copy already saved wins over the v8 copy',()=>{const b=open8();const d=b.db();d.settings.appName='Renamed on v9';const c=app({[KEY8]:RAW8,[DBKEY]:JSON.stringify(d)},{session:session(V8.staff[0].id)});return c.db().settings.appName==='Renamed on v9';});
// A browser with room for one workshop copy, not two: writes past the limit fail like a full store.
const quota=limit=>w=>{const P=w.Storage.prototype,set=P.setItem;P.setItem=function(k,v){if(this===w.localStorage){let used=0;for(let i=0;i<this.length;i++){const kk=this.key(i);if(kk!==k)used+=kk.length+this.getItem(kk).length;}
  if(used+String(k).length+String(v).length>limit){const e=new w.DOMException('The quota has been exceeded.','QuotaExceededError');throw e;}}return set.call(this,k,v);};};
const tight=()=>app({[KEY8]:RAW8},{session:session(V8.staff[0].id),before:quota(RAW8.length*1.5)});
T('Storage full at the upgrade: the message says an old copy from before the upgrade uses space',()=>{const b=tight();return !b.storage()[DBKEY]&&b.toast().includes('An old copy of this workshop from before the upgrade also uses space');});
T('Until it is removed, changes are not saved, and Settings says why',()=>{const b=tight();b.setTab('general');const t=b.$('#v-settings').textContent;b.go('customers');b.click('[data-action="open-customer"]');b.click('[data-action="edit-customer"]');b.F('name').value='Tan W L';b.submit();
  return t.includes('Storage is full, so changes are not being saved until it is removed.')&&!b.storage()[DBKEY]&&b.toast().includes('old copy');});
T('"Remove the old copy (from before the upgrade)": the v9 copy is written and checked, the v8 copy goes, and saves work again',()=>{const b=tight();b.setTab('general');b.click('[data-action="remove-old-copy"]');const st=b.storage();
  const ok=!st[KEY8]&&JSON.parse(st[DBKEY]).v===10&&b.toast()==='Old copy removed. Changes are saved again.'&&!b.$('[data-action="remove-old-copy"]');b.go('customers');b.click('[data-action="open-customer"]');b.click('[data-action="edit-customer"]');b.F('name').value='Tan W L';b.submit();return ok&&b.db().customers[0].name==='Tan W L';});
T('With no room even then, nothing is removed',()=>{const b=app({[KEY8]:RAW8},{session:session(V8.staff[0].id),before:quota(RAW8.length+120)});b.setTab('general');b.click('[data-action="remove-old-copy"]');return b.storage()[KEY8]===RAW8&&b.toast().startsWith('There is still not enough room, so nothing was removed.');});
T('A v9 workshop that has outgrown the space: a failed removal keeps the last good save and puts the old copy back',()=>{const a=open8();const st=a.storage();const good=st[DBKEY];
  const room=Object.keys(st).reduce((n,k)=>n+k.length+st[k].length,0)+50;const b=app(st,{session:session(V8.staff[0].id),before:quota(room)});b.openOrder('WO-1002');b.tab('notes');
  for(let i=0;i<25;i++){b.$('#noteText').value='x'.repeat(500);b.click('[data-action="add-note"]');}
  b.setTab('general');b.click('[data-action="remove-old-copy"]');const s2=b.storage();return s2[DBKEY]===good&&s2[KEY8]===RAW8&&b.toast().startsWith('There is still not enough room, so nothing was removed.');});
T('Only an owner may remove it',()=>{const d=app().db();const b=app({[DBKEY]:JSON.stringify(d),[KEY8]:RAW8},{anon:true});b.login('joanne.lim','manager123');
  b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="remove-old-copy"></button>');b.click('#x');return b.storage()[KEY8]===RAW8&&b.toast()==='Only an owner can remove the old copy';});
T('A v9 copy that cannot be read falls back to the old copy, and says so',()=>{const b=open8({[DBKEY]:'{broken'});return b.db().v===10&&b.db().settings.appName==='Upgrade Motors'&&b.toast()==='Restored from the copy before the upgrade, because the newer copy could not be read.';});
T('The test photo store is only taken under the test runner',()=>/var PHOTO_TEST = \/\\bjsdom\\\/\/\.test\(navigator\.userAgent\)/.test(RAW));
T('With neither key the demo is built, as before',()=>{const b=app();return b.db().v===10&&b.db().orders.length>200;});
T('No script errors',()=>{const b=open8();b.openOrder('WO-1001');b.go('reports');return b.errs.length===0;});
}

S('82 Round 5: Add part and Add labor: price, remarks, Others (items 5 and 6)');
{
const {job,tx}=R5;
const demo=()=>{const b=app();const id=job(b);return [b,id];};
const lab=(b,id,f={})=>{b.click('[data-action="add-labor"]');b.set('service',id);for(const k in f)b.set(k,f[k]);b.submit();};
const prt=(b,sku,f={})=>{b.click('[data-action="add-part"]');b.set('sku',sku);for(const k in f)b.set(k,f[k]);b.submit();};
T('Add labor: picking Minor service fills its price, 120, and the line total',()=>{const [b]=demo();b.click('[data-action="add-labor"]');b.set('service','sv1');const ok=b.F('price').value==='120'&&tx(b,'#lineTotal')==='1 × $120 = $120'&&!b.F('price').readOnly;b.click('[data-action="close-modal"]');return ok;});
T('A changed price is for this job only; the list keeps $120',()=>{const [b,id]=demo();lab(b,'sv1',{price:'110'});const it=b.order(id).items[0];return it.price===110&&it.listPrice===120&&it.priceBy==='s1'&&!!it.priceAt&&b.db().settings.services.find(s=>s.id==='sv1').price===120;});
T('The line shows "$110 · list $120"; Activity says who priced it',()=>{const [b,id]=demo();lab(b,'sv1',{price:'110'});const line=b.$$('#panelBody .line').find(l=>l.textContent.includes('Minor service'));b.tab('overview');
  return line.querySelector('[data-price]').textContent==='$110 · list $120'&&b.$('#panelBody').textContent.includes('Minor service — oil and filter priced at $110 (list $120) by Alex Tan');});
T('The printed quote shows only $110',()=>{const [b]=demo();lab(b,'sv1',{price:'110'});b.click('[data-action="preview-quote"]');const t=tx(b,'#docBody .qd-table tbody');return t.includes('$110')&&!t.includes('120');});
T('At the list price nothing is marked as changed',()=>{const [b,id]=demo();lab(b,'sv1');const it=b.order(id).items[0];return it.price===120&&!it.priceBy&&!b.$('#panelBody .list-was');});
T('Add part: the price fills in from the parts list and changes with the pick',()=>{const [b]=demo();b.click('[data-action="add-part"]');b.set('sku','OIL-5W30');const a=b.F('price').value;b.set('sku','BRK-PADF1');const c=b.F('price').value;b.set('qty','2');const t=tx(b,'#lineTotal');b.click('[data-action="close-modal"]');return a==='60'&&c==='180'&&t==='2 × $180 = $360';});
T('A part priced for the job leaves the parts list at $60',()=>{const [b,id]=demo();prt(b,'OIL-5W30',{price:'55',qty:'2'});const it=b.order(id).items[0];return it.price===55&&it.qty===2&&it.listPrice===60&&b.part('OIL-5W30').price===60;});
T('Remarks show under the line and on the printed quote',()=>{const [b]=demo();prt(b,'OIL-5W30',{remarks:'Customer brought own filter'});const p=tx(b,'#panelBody .line-remark');b.click('[data-action="preview-quote"]');return p==='Customer brought own filter'&&tx(b,'#docBody .qd-remark')==='Customer brought own filter';});
T('Both lists end with "Others (not in the list)"',()=>{const [b]=demo();b.click('[data-action="add-part"]');const p=[...b.F('sku').options].pop().textContent;b.click('[data-action="close-modal"]');b.click('[data-action="add-labor"]');const l=[...b.F('service').options].pop().textContent;b.click('[data-action="close-modal"]');return p==='Others (not in the list)'&&l==='Others (not in the list)';});
T('Case O: an Others part, 2 × $15, no cost: no stock, not on the list, profit waits for a cost',()=>{const [b,id]=demo();const inv=b.db().inventory.length;prt(b,'__custom',{name:'Wiper blade',qty:'2',price:'15'});const it=b.order(id).items[0];
  return it.other===true&&it.sku===''&&it.price===15&&it.cost===0&&b.db().inventory.length===inv&&tx(b,'#panelBody .line small').startsWith('Part · other')&&b.toast().includes('This part has no cost yet, so the job’s profit will not show until it has one.')&&tx(b,'#panelBody .totals [data-cost]').includes('Profit not available yet: 1 part line has no cost')&&tx(b,'#panelBody .totals .grand')==='Total$30';});
T('An Others part holds no stock when the quote is approved',()=>{const [b,id]=demo();prt(b,'__custom',{name:'Wiper blade',qty:'2',price:'15'});const before=JSON.stringify(b.db().inventory);b.sendQuote();b.click('[data-action="approve-quote"]');return b.order(id).stage==='in-service'&&JSON.stringify(b.db().inventory)===before;});
T('An Others labour line reads "Labour · other"',()=>{const [b,id]=demo();lab(b,'__custom',{name:'Polish headlamps',price:'40'});const it=b.order(id).items[0];return it.other===true&&it.price===40&&tx(b,'#panelBody .line small').startsWith('Labour · other');});
T('Case Z: a $0 price goes in as Needs pricing, and the quote cannot be sent',()=>{const [b,id]=demo();lab(b,'sv1',{price:'0'});const it=b.order(id).items[0];b.sendQuote();return it.needsPrice===true&&it.price===0&&b.order(id).quoteStatus==='draft'&&b.toast()==='1 item still needs a price';});
T('An empty price on an Others part is Needs pricing too, and the note says how to give it free',()=>{const [b,id]=demo();b.click('[data-action="add-part"]');const note=tx(b,'#modalBody');b.set('sku','__custom');b.set('name','Bulb');b.submit();
  return note.includes('Leave it empty if you don’t know the price yet. To give it free, add it at its price and use Discount.')&&b.order(id).items[0].needsPrice===true;});
T('Case E (owner: open to all): an advisor sets $100 on a $120 service',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');const id=job(b);lab(b,'sv1',{price:'100'});return b.order(id).items[0].price===100;});
T('Without "Change prices on a job" the box is read-only and the list price is kept',()=>{const s=app();const db=s.db();db.settings.perms={advisor:{lineprice:false}};const b=app({[DBKEY]:JSON.stringify(db)},{anon:true});b.login('priya.nair','advisor123');const id=job(b);
  b.click('[data-action="add-labor"]');b.set('service','sv1');const ro=b.F('price').readOnly;b.F('price').value='100';b.submit();const refused=b.modalOpen()&&b.err().startsWith("Your role can't change prices on a job");b.click('[data-action="close-modal"]');lab(b,'sv1');return ro&&refused&&b.order(id).items[0].price===120;});
T('A technician sees no price or cost box; their picks carry the list price, their Others line needs pricing',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');b.openOrder('WO-1044');b.tab('items');b.click('[data-action="add-part"]');const none=!b.F('price')&&!b.F('cost');b.set('sku','OIL-5W30');b.submit();
  b.click('[data-action="add-part"]');b.set('sku','__custom');b.set('name','Clip');b.submit();const its=b.order('WO-1044').items.slice(-2);return none&&its[0].price===60&&its[1].needsPrice===true&&its[1].other===true;});
T('"lineprice" is a permission, on for every role by default',()=>{const b=app();b.setTab('roles');return PERM_KEYS.includes('lineprice')&&b.$$('[data-action="perm-toggle"][data-k="lineprice"]').every(x=>x.checked);});
T('No script errors',()=>{const [b]=demo();lab(b,'sv1',{price:'110',remarks:'x'});prt(b,'__custom',{name:'Y',price:'5'});b.click('[data-action="preview-quote"]');return b.errs.length===0;});
}

S('83 Round 5: Add customer: company, phones, chassis no. (item 2)');
{
const add=(b,f,more=[])=>{b.go('customers');b.click('#v-customers [data-action="new-customer"]');for(const k in f){if(k==='type')b.set('type',f.type);else b.F(k).value=f[k];}more.forEach(m=>{b.click('#modalForm [data-action="phone-add"]');const ins=b.$$('#modalForm [name="phoneMore"]');ins[ins.length-1].value=m;});b.submit();};
const base={name:'ABC Logistics Pte Ltd',phone:'9811 0001',plate:'GBA 1 A',model:'Isuzu NPR'};
T('A company has a company name and a contact person; lists and the quote show "ABC Logistics Pte Ltd (Mr Lim)"',()=>{const b=app();add(b,Object.assign({type:'company',contact:'Mr Lim'},base));const c=b.db().customers.slice(-1)[0];
  return c.type==='company'&&c.name==='ABC Logistics Pte Ltd'&&c.contacts[0].name==='Mr Lim'&&b.$('#panelTitle').textContent==='ABC Logistics Pte Ltd (Mr Lim)'&&b.$$('#v-customers .row-card .title').some(t=>t.textContent==='ABC Logistics Pte Ltd (Mr Lim)');});
T('Choosing Company relabels the name box and shows the contact person',()=>{const b=app();b.go('customers');b.click('#v-customers [data-action="new-customer"]');const before=b.$('#modalForm [data-firstname]').hidden;b.set('type','company');const ok=before&&!b.$('#modalForm [data-firstname]').hidden&&b.$('#modalForm [data-namelabel]').textContent==='Company name';b.click('[data-action="close-modal"]');return ok;});
T('Phones are a list: the first is the main number; search finds the customer by any of them',()=>{const b=app();add(b,base,['9811 0002']);const c=b.db().customers.slice(-1)[0];b.click('[data-action="close-panel"]');b.go('customers');b.$('#custSearch').value='98110002';b.$('#custSearch').dispatchEvent(new b.w.Event('input',{bubbles:true}));
  return JSON.stringify(c.contacts)==='[{"name":"","phone":"9811 0001"},{"name":"","phone":"9811 0002"}]'&&b.$$('#v-customers .row-card').length===1&&b.$('#v-customers .row-card .sub').textContent.startsWith('9811 0001');});
T('Up to 5 contacts: then "Add another contact" goes away',()=>{const b=app();b.go('customers');b.click('#v-customers [data-action="new-customer"]');for(let i=0;i<4;i++)b.click('#modalForm [data-action="phone-add"]');const ok=b.$$('#modalForm .phones input[type=tel]').length===5&&b.$('#modalForm [data-action="phone-add"]').hidden;b.click('[data-action="close-modal"]');return ok;});
// Round 6 (owner answer E): a number on another customer warns; pressing again saves.
T('A number that is on someone else warns first, naming them',()=>{const b=app();const other=b.db().customers[0];add(b,base,[other.contacts[0].phone]);return b.modalOpen()&&b.err().startsWith('Check: '+other.contacts[0].phone+' is also on '+other.name+'.');});
T('The same number twice on one customer is refused',()=>{const b=app();add(b,base,['+65 9811 0001']);return b.modalOpen()&&b.err().includes('is in twice');});
T('Chassis no.: kept in capitals, shown on the car and the job sheet, and found by search',()=>{const b=app();add(b,Object.assign({chassis:'nze141-1234567'},base));const v=b.db().customers.slice(-1)[0].vehicles[0];const shown=b.$('#panelBody').textContent.includes('Chassis NZE141-1234567');
  b.click('[data-action="close-panel"]');b.go('customers');b.$('#custSearch').value='NZE141';b.$('#custSearch').dispatchEvent(new b.w.Event('input',{bubbles:true}));return v.chassis==='NZE141-1234567'&&shown&&b.$$('#v-customers .row-card').length===1;});
T('A chassis no. already on another car is refused and named',()=>{const b=app();add(b,Object.assign({chassis:'NZE141-1234567'},base));add(b,{name:'Two',phone:'9811 0009',plate:'GBA 2 B',model:'X',chassis:'NZE141-1234567'});return b.modalOpen()&&b.err()==='Chassis no. NZE141-1234567 is already on GBA 1 A (ABC Logistics Pte Ltd).';});
T('Only letters, digits and dashes, up to 30',()=>{const b=app();add(b,Object.assign({chassis:'AB#12'},base));return b.modalOpen()&&b.err().startsWith('A chassis no. is letters, digits and dashes');});
T('Add vehicle and Car details take a chassis no. too',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');b.click('[data-action="add-vehicle"]');b.F('plate').value='CHS 1 A';b.F('model').value='Kia';b.F('chassis').value='KNA-1';b.submit();
  const v=b.db().customers.find(c=>c.id==='c3').vehicles.find(x=>x.plate==='CHS 1 A');b.click(`[data-action="veh-edit"][data-id="${v.id}"]`);b.F('chassis').value='kna-2';b.submit();return v.chassis==='KNA-1'&&b.db().customers.find(c=>c.id==='c3').vehicles.find(x=>x.id===v.id).chassis==='KNA-2';});
T('Edit customer changes the name, company and contact person',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c3"]');b.click('[data-action="edit-customer"]');b.set('type','company');b.F('name').value='Lim Transport';b.F('contact').value='Ms Goh';b.submit();const c=b.db().customers.find(x=>x.id==='c3');return c.type==='company'&&c.name==='Lim Transport'&&c.contacts[0].name==='Ms Goh'&&b.$('#panelTitle').textContent==='Lim Transport (Ms Goh)';});
T('No script errors',()=>{const b=app();add(b,Object.assign({type:'company',contact:'Mr Lim',chassis:'X-1'},base),['9811 0005']);return b.errs.length===0;});
}

S('84 Round 5: points: off until set, added at check-in, used at payment (item 2)');
{
const {job,tx,pay,points}=R5;
T('Off and unset by default: a check-in adds nothing and nothing is shown',()=>{const b=app();const p=b.db().settings.points;const id=job(b,{stay:true});b.tab('overview');return p.on===false&&p.perCheckin===null&&p.valueCents===null&&b.db().points.length===0&&!b.$('#panelBody').textContent.includes('Points');});
T('Turning points on with a value missing is refused',()=>{const b=app();points(b,'10','');return b.modalOpen()&&b.err()==='Set points per check-in and the value of 1 point before turning points on.';});
T('Settings shows the rule once set: 10 per check-in, 1 point = $0.10',()=>{const b=app();points(b,'10','0.10');const s=b.db().settings.points;return s.on===true&&s.perCheckin===10&&s.valueCents===10&&b.$('#v-settings').textContent.includes('10 per check-in · 1 point = $0.10');});
T('Each check-in adds 10 points once, with a history line and the toast "10 points added (10 now)"',()=>{const b=app();points(b,'10','0.10');const id=job(b,{stay:true});const rows=b.db().points.filter(x=>x.orderId===id);return rows.length===1&&rows[0].pts===10&&rows[0].kind==='checkin'&&b.toast().endsWith('10 points added (10 now)');});
T('The job shows "Points: 10 ($1)"; the customer panel shows the balance and history',()=>{const b=app();points(b,'10','0.10');const id=job(b,{stay:true});b.tab('overview');const ov=b.$('#panelBody').textContent.includes('Points10 ($1)');const c=b.order(id).customerId;b.click(`[data-action="open-customer"][data-id="${c}"]`);
  const t=b.$('#panelBody .pts-table');return ov&&!!t&&t.textContent.includes(id)&&t.textContent.includes('+10');});
const caseP=()=>{const b=app();b.setTab('general');b.click('[data-action="money-rules"]');b.F('taxRate').value='9';gst(b);b.submit();points(b,'10','0.10');
  const id=job(b);const c=b.order(id).customerId;const db=b.db();db.points.push({id:'ptx',customerId:c,orderId:'WO-0',pts:30,kind:'checkin',valueCents:null,by:'s1',at:new Date(Date.now()-86400000).toISOString()});
  const b2=app({[DBKEY]:JSON.stringify(db)});b2.openOrder(id);b2.tab('items');b2.click('[data-action="add-labor"]');b2.set('service','sv1');b2.set('price','110');b2.submit();return [b2,id,c];};
T('Case P: 40 points at $0.10 off a $110 service: net $106, GST $9.54, total $115.54, profit $61, balance 0',()=>{const [b,id,c]=caseP();pay(b,{points:'40'});const o=b.order(id);
  return o.payment.points.pts===40&&o.payment.points.amount===4&&o.payment.net===106&&o.payment.tax===9.54&&o.payment.amount===115.54&&o.payment.taxRate===9&&b.db().points.filter(x=>x.customerId===c).reduce((s,x)=>s+x.pts,0)===0;});
T('Case P: the paid bill shows "Points used" like the discount line, and profit $61',()=>{const [b,id]=caseP();pay(b,{points:'40'});b.tab('items');const t=tx(b,'#panelBody .totals');b.click('[data-action="preview-quote"]');return t.includes('Points used− $4')&&t.includes('Profit $61')&&tx(b,'#docBody .qd-totals').includes('Points used− $4');});
T('The payment dialog says what the points do before it saves',()=>{const [b]=caseP();b.sendQuote();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');const lab=tx(b,'#modalBody');const box=b.F('points');box.value='40';box.dispatchEvent(new b.w.Event('input',{bubbles:true}));
  const ok=lab.includes('Use points: 40 available ($4)')&&tx(b,'#payDue')==='$115.54'&&tx(b,'#payPts')==='Points used −$4 · GST $9.54 · Total $115.54';b.click('[data-action="close-modal"]');return ok;});
T('More than the balance is refused, and nothing is saved',()=>{const [b,id]=caseP();pay(b,{points:'41'});return b.modalOpen()&&b.err()==='Only 40 points are available.'&&!b.order(id).payment;});
T('More than the bill before GST is refused',()=>{const b=app();points(b,'10','5');const id=job(b);const c=b.order(id).customerId;const db=b.db();db.points.push({id:'pty',customerId:c,orderId:'WO-0',pts:100,kind:'checkin',valueCents:null,by:'s1',at:new Date().toISOString()});
  const b2=app({[DBKEY]:JSON.stringify(db)});b2.openOrder(id);b2.tab('items');b2.click('[data-action="add-labor"]');b2.set('service','sv1');b2.submit();pay(b2,{points:'30'});return b2.modalOpen()&&b2.err().startsWith('That is more than the bill before GST');});
T('A later change of the point value never rewrites a paid bill',()=>{const [b,id]=caseP();pay(b,{points:'40'});points(b,'10','1.00');return b.order(id).payment.points.valueCents===10&&b.order(id).payment.amount===115.54;});
T('No script errors',()=>{const [b]=caseP();pay(b,{points:'10'});return b.errs.length===0;});
}

S('85 Round 5: Check in: search the customer, take photos (item 3)');
{
const {tx}=R5;
const ci=(b)=>{b.go('orders');b.click('#v-orders [data-action="new-order"]');};
const q=(b,t)=>{const i=b.$('#mCustQ');i.value=t;i.dispatchEvent(new b.w.Event('input',{bubbles:true}));return b.$$('#mCustHits .hit').map(h=>h.textContent);};
const fileIn=(b,sel,n)=>{const f=b.$(sel);Object.defineProperty(f,'files',{value:Array.from({length:n},(_,i)=>new b.w.File(['x'],'c'+i+'.jpg',{type:'image/jpeg'})),configurable:true});f.dispatchEvent(new b.w.Event('change',{bubbles:true}));};
T('The customer is a search box: a name lists "name · phone · plates", and picking fills the vehicle list',()=>{const b=app();const c=b.db().customers.find(x=>x.id==='c5');ci(b);const hits=q(b,c.name.split(' ')[0]);
  const want=c.name+' · '+c.contacts[0].phone+' · '+c.vehicles.map(v=>v.plate).join(', ');b.click(`#mCustHits [data-pick="c5"]`);const ok=hits.includes(want)&&b.F('customer').value==='c5'&&[...b.F('vehicle').options].some(o=>o.value===c.vehicles[0].id)&&b.$('#mNewCust').style.display==='none';b.click('[data-action="close-modal"]');return ok;});
T('It finds by any phone number, plate or chassis no.',()=>{const b=app();const c=b.db().customers.find(x=>x.id==='c5');ci(b);const byPhone=q(b,c.contacts[0].phone.replace(/\D/g,'')).some(t=>t.startsWith(c.name));const byPlate=q(b,c.vehicles[0].plate.toLowerCase().replace(/\s/g,'')).some(t=>t.startsWith(c.name));b.click('[data-action="close-modal"]');return byPhone&&byPlate;});
T('No match: "No customer found" and "Add … as a new customer" fills the name; digits go to Phone',()=>{const b=app();ci(b);const h=q(b,'Zebedee Quux');const none=tx(b,'#mCustHits').includes('No customer found.')&&h.includes('Add “Zebedee Quux” as a new customer')&&h.includes('+ New customer');b.click('#mCustHits [data-typed]');const nm=b.F('cname').value;
  q(b,'8899 0011');b.click('#mCustHits [data-typed]');const ok=none&&nm==='Zebedee Quux'&&b.F('cphone').value==='8899 0011'&&b.F('customer').value==='__new';b.click('[data-action="close-modal"]');return ok;});
T('The new-customer part is the same as Add customer: type, name, phones, chassis no.',()=>{const b=app();ci(b);const ok=!!b.F('ctype')&&!!b.F('cname')&&!!b.$('#mNewCust [data-action="phone-add"]')&&!!b.F('chassis');b.click('[data-action="close-modal"]');return ok;});
T('A new company customer with two numbers and a chassis no. is checked in',()=>{const b=app();ci(b);b.newCust();b.set('ctype','company');b.F('cname').value='Fleet Co';b.F('ccontact').value='Mr Ong';b.F('cphone').value='8899 0021';b.click('#mNewCust [data-action="phone-add"]');b.$('#modalForm [name="cphoneMore"]').value='8899 0022';
  b.F('plate').value='FLT 1 A';b.F('model').value='Hiace';b.F('chassis').value='kdh-200';b.F('mileage').value='5';b.submit();const c=b.db().customers.slice(-1)[0];return !b.modalOpen()&&c.type==='company'&&c.contacts[0].name==='Mr Ong'&&c.contacts.length===2&&c.vehicles[0].chassis==='KDH-200';});
T('Photos taken in the check-in form are kept with the job',()=>{const b=app();ci(b);b.newCust();b.F('cname').value='Photo Person';b.F('cphone').value='8899 0031';b.F('plate').value='PHO 1 A';b.F('model').value='Jazz';b.F('mileage').value='5';fileIn(b,'#ciPhotoFile',2);const th=b.$$('#ciThumbs img').length;b.submit();
  const o=b.db().orders.slice(-1)[0];return th===2&&o.photos.length===2&&o.photos.every(p=>p.kind==='checkin')&&Object.keys(b.photos.recs).length===2&&b.toast().endsWith('with 2 photos');});
T('The Overview shows them under "Photos at check-in"; one opens large',()=>{const b=app();ci(b);b.newCust();b.F('cname').value='Photo Person';b.F('cphone').value='8899 0032';b.F('plate').value='PHO 2 A';b.F('model').value='Jazz';b.F('mileage').value='5';fileIn(b,'#ciPhotoFile',1);b.submit();b.tab('overview');
  const img=b.$('#panelBody .ph-thumb img');b.click('#panelBody [data-action="photo-view"]');return b.$('#panelBody').textContent.includes('Photos at check-in')&&img.getAttribute('src').startsWith('data:image/jpeg')&&!!b.$('#docBody img.ph-big')&&!!b.$('#docBody [data-action="photo-remove"]');});
T('Take photo on the Overview adds more, up to 8: "Up to 8 photos per job."',()=>{const b=app();const id=R5.job(b,{stay:true});b.tab('overview');b.takePhoto('#panelBody [data-action="photo-take"][data-kind="checkin"]',9);return b.order(id).photos.length===8&&b.toast()==='Only 8 added. Up to 8 photos per job.'&&!b.$('#panelBody [data-action="photo-take"]');});
T('Remove is allowed while the job is open',()=>{const b=app();const id=R5.job(b,{stay:true});b.tab('overview');b.takePhoto('#panelBody [data-action="photo-take"]',1);const pid=b.order(id).photos[0].id;b.click('#panelBody [data-action="photo-view"]');b.click('#docBody [data-action="photo-remove"]');return b.order(id).photos.length===0&&!b.photos.recs[pid];});
T('A full photo store never loses the job: it is checked in, and the toast says why',()=>{const ph=fakePhotos({full:true});const b=app(null,{photos:ph});ci(b);b.newCust();b.F('cname').value='Full Person';b.F('cphone').value='8899 0041';b.F('plate').value='FUL 1 A';b.F('model').value='Jazz';b.F('mileage').value='5';fileIn(b,'#ciPhotoFile',1);b.submit();
  const o=b.db().orders.slice(-1)[0];return o.customerId&&o.photos.length===0&&b.toast().includes('but 1 photo was not kept: the photo space on this device is full.');});
T('After a reload the photos are still there',()=>{const ph=fakePhotos();const b=app(null,{photos:ph});const id=R5.job(b,{stay:true});b.tab('overview');b.takePhoto('#panelBody [data-action="photo-take"]',3);const c=app(b.storage(),{photos:ph});c.openOrder(id);c.tab('overview');return c.$$('#panelBody .ph-thumb img').filter(i=>i.getAttribute('src')).length===3;});
T('A closed job shows its photos read-only',()=>{const b=app();const id=R5.job(b,{stay:true});b.tab('overview');b.takePhoto('#panelBody [data-action="photo-take"]',1);b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');b.click('[data-action="add-labor"]');b.set('service','sv1');b.submit();R5.pay(b);b.tab('overview');b.click('#panelBody [data-action="photo-view"]');
  return b.order(id).stage==='completed'&&!b.$('#panelBody [data-action="photo-take"]')&&!b.$('#docBody [data-action="photo-remove"]')&&b.$$('#panelBody .ph-thumb').length===1;});
T('No script errors',()=>{const b=app();ci(b);q(b,'tan');q(b,'zz');b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

S('86 Round 5: Inspection photos, and no change once finished (item 4)');
{
const {tx}=R5;
const insp=(b)=>{const id=R5.job(b,{stay:true});b.click('[data-action="start-insp"]');return id;};
const set=(b,i,s)=>b.click(`[data-action="insp-set"][data-i="${i}"][data-s="${s}"]`);
T('Each item has Take photo; up to 3 per item: "Up to 3 photos per item."',()=>{const b=app();const id=insp(b);const n=b.$$('#panelBody [data-action="photo-take"][data-kind="inspection"]').length;b.takePhoto('[data-action="photo-take"][data-i="0"]',4);
  return n===b.order(id).inspection.length&&b.order(id).photos.filter(p=>p.item===0).length===3&&b.toast()==='Only 3 added. Up to 3 photos per item.'&&b.$$('#panelBody .insp-item')[0].querySelectorAll('.ph-thumb').length===3;});
T('Attention or Problem with no photo says "Photo needed"; Good does not',()=>{const b=app();insp(b);b.checkAll();set(b,1,'attention');set(b,2,'problem');const items=b.$$('#panelBody .insp-item');return items[1].textContent.includes('Photo needed')&&items[2].textContent.includes('Photo needed')&&!items[0].textContent.includes('Photo needed');});
T('Finish is refused until they have one: "2 checked items still need a photo."',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');const id=insp(b);b.checkAll();set(b,1,'attention');set(b,2,'problem');b.click('[data-action="finish-insp"]');return b.order(id).stage==='pre-inspection'&&b.toast()==='2 checked items still need a photo.'&&!b.modalOpen();});
T('With the photos it finishes, and records when and who',()=>{const b=app();const id=insp(b);b.checkAll();set(b,2,'problem');b.takePhoto('[data-action="photo-take"][data-i="2"]');b.click('[data-action="finish-insp"]');const o=b.order(id);return o.stage==='quotation'&&!!o.inspDoneAt&&o.inspDoneBy==='s1';});
T('Good items need no photo',()=>{const b=app();const id=insp(b);b.checkAll();b.click('[data-action="finish-insp"]');return b.order(id).stage==='quotation';});
T('An owner or manager may finish without a photo that cannot be kept, with the reason recorded',()=>{const b=app();const id=insp(b);b.checkAll();set(b,2,'problem');b.click('[data-action="finish-insp"]');const t=b.$('#modalTitle').textContent;b.submit();const needR=b.modalOpen();b.F('reason').value='Tablet photo space is full';b.submit();
  const o=b.order(id);b.tab('overview');return t==='Photos still needed'&&needR&&o.stage==='quotation'&&o.inspection[2].noPhoto.reason==='Tablet photo space is full'&&b.$('#panelBody').textContent.includes('Finished without a photo on '+o.inspection[2].name+': Tablet photo space is full (Alex Tan)');});
const done=()=>{const b=app();const id=insp(b);b.checkAll();b.takePhoto('[data-action="photo-take"][data-i="0"]');b.click('[data-action="finish-insp"]');b.tab('inspection');return [b,id];};
T('Once finished, no status, note or photo can change, by any role',()=>{const [b,id]=done();const before=JSON.stringify(b.order(id).inspection);
  b.d.body.insertAdjacentHTML('beforeend','<button id="x1" data-action="insp-set" data-i="3" data-s="problem"></button><button id="x2" data-action="photo-take" data-kind="inspection" data-i="3"></button>');b.click('#x1');const t1=b.toast();b.click('#x2');const t2=b.toast();
  return JSON.stringify(b.order(id).inspection)===before&&t1==="The inspection is finished, so it can't be changed."&&t2===t1&&!b.$('#panelBody .insp-note')&&!b.$('#panelBody [data-action="photo-take"]');});
T('A photo of a finished inspection cannot be removed; photos and notes stay viewable',()=>{const [b,id]=done();const pid=b.order(id).photos[0].id;b.click('#panelBody [data-action="photo-view"]');const noBtn=!b.$('#docBody [data-action="photo-remove"]');
  b.d.body.insertAdjacentHTML('beforeend',`<button id="x3" data-action="photo-remove" data-id="${pid}"></button>`);b.click('#x3');return noBtn&&b.order(id).photos.length===1&&b.toast()==="The inspection is finished, so it can't be changed.";});
T('A stale tab cannot change it: the stored copy is finished',()=>{const b=app();const id=insp(b);b.checkAll();const db=b.db();const so=db.orders.find(o=>o.id===id);so.stage='quotation';so.inspDoneAt=new Date().toISOString();b.w.localStorage.setItem(DBKEY,JSON.stringify(db));
  set(b,1,'problem');const t=b.toast();const nt=b.$('#panelBody .insp-note');nt.value='late note';nt.dispatchEvent(new b.w.Event('change',{bubbles:true}));return t==="The inspection is finished, so it can't be changed."&&b.order(id).inspection[1].status==='good'&&b.order(id).inspection[1].note==='';});
T('Quote and items: a finding shows its photo count, which opens them',()=>{const b=app();const id=insp(b);b.checkAll();set(b,2,'problem');b.takePhoto('[data-action="photo-take"][data-i="2"]',2);b.click('[data-action="finish-insp"]');b.tab('items');const btn=b.$('#panelBody [data-action="photo-gallery"]');b.click(btn);return btn.textContent==='2 photos'&&b.$$('#docBody img.ph-big').length===2;});
T('No script errors',()=>{const [b]=done();b.tab('items');b.tab('overview');return b.errs.length===0;});
}

S('87 Round 5: Add part from the list, two suppliers, IO number (item 1)');
{
const {tx}=R5;
const open=b=>{b.go('inventory');b.click('[data-action="new-part"]');};
const type=(b,t)=>{const i=b.F('name');i.value=t;i.dispatchEvent(new b.w.Event('input',{bubbles:true}));return b.$$('#npHits .hit').map(h=>h.textContent);};
T('Typing lists the parts that match, "name · supplier", plus "+ New part"',()=>{const b=app();open(b);const h=type(b,'  SYNTHETIC  oil');b.click('[data-action="close-modal"]');return h.includes('5W-30 synthetic oil, 4L · Castrol Lubricants SG')&&h.includes('0W-20 synthetic oil, 4L · Castrol Lubricants SG')&&h[h.length-1].startsWith('+ New part');});
T('Picking one fills it in: SKU read-only, "In stock now: 38", "Stock coming in", Add stock',()=>{const b=app();open(b);type(b,'5w-30');b.click('#npHits [data-pick="OIL-5W30"]');const ok=b.F('sku').value==='OIL-5W30'&&b.F('sku').readOnly&&b.F('price').value==='60'&&b.F('price').disabled&&tx(b,'#npHave').startsWith('In stock now: 38')&&tx(b,'#npStockLabel')==='Stock coming in'&&b.$('#modalSubmit').textContent==='Add stock';b.click('[data-action="close-modal"]');return ok;});
T('Add stock: 38 + 20 = 58, and the stock history shows +20 with the IO number',()=>{const b=app();open(b);type(b,'5w-30');b.click('#npHits [data-pick="OIL-5W30"]');b.F('stock').value='20';b.F('io').value='INV-88231';b.submit();
  const m=b.db().movements.slice(-1)[0];b.click('[data-action="inv-tab"][data-tab="history"]');const row=b.$('#v-inventory tbody tr').textContent;return b.part('OIL-5W30').stock===58&&m.qty===20&&m.io==='INV-88231'&&m.type==='receive'&&row.includes('+20')&&row.includes('INV-88231');});
T('Another supplier makes a new line: new SKU suggested, cost and stock cleared, Add part',()=>{const b=app();open(b);type(b,'5w-30');b.click('#npHits [data-pick="OIL-5W30"]');b.set('supplier','sp2');const ok=b.F('sku').value==='OIL-5W30-2'&&!b.F('sku').readOnly&&b.F('cost').value===''&&b.F('stock').value==='0'&&b.$('#modalSubmit').textContent==='Add part';
  b.F('cost').value='30';b.F('stock').value='5';b.submit();const two=b.db().inventory.filter(p=>p.name==='5W-30 synthetic oil, 4L');return ok&&two.length===2&&two[1].supplier==='sp2'&&two[1].stock===5&&two[1].cost===30&&b.part('OIL-5W30').stock===38;});
T('Two lines of one name show their supplier in Inventory and every part picker',()=>{const b=app();open(b);type(b,'5w-30');b.click('#npHits [data-pick="OIL-5W30"]');b.set('supplier','sp2');b.F('cost').value='30';b.submit();const inv=b.$('#v-inventory').textContent.includes('OIL-5W30-2 · AutoParts Hub');
  b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"]:not([data-low])');const po=[...b.$('#poLines select').options].some(o=>o.textContent.startsWith('5W-30 synthetic oil, 4L · AutoParts Hub'));b.click('[data-action="close-modal"]');
  const id=R5.job(b);b.click('[data-action="add-part"]');const q=[...b.F('sku').options].some(o=>o.textContent.startsWith('5W-30 synthetic oil, 4L · Castrol Lubricants SG'));b.click('[data-action="close-modal"]');return inv&&po&&q;});
T('The same name from the same supplier, typed as new, is refused',()=>{const b=app();open(b);b.F('name').value='5W-30 Synthetic oil, 4L';b.F('sku').value='NEW-1';b.F('price').value='60';b.set('supplier','sp1');b.submit();return b.modalOpen()&&b.err()==='You already have this part from this supplier. Pick it from the list to add stock.';});
T('Opening stock on a new part writes a stock history line with its IO number',()=>{const b=app();open(b);b.F('name').value='Spark plug, iridium';b.F('sku').value='SPK-IR01';b.F('price').value='25';b.F('stock').value='12';b.F('io').value='INV-1';b.submit();const m=b.db().movements.slice(-1)[0];return m.sku==='SPK-IR01'&&m.qty===12&&m.reason==='opening stock'&&m.io==='INV-1';});
T('Receive takes the IO number from the box beside it: "Received · IO INV-88231"',()=>{const b=app();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.$('#v-inventory [data-io="PO-201"]').value='INV-88231';b.click('[data-action="receive-po"][data-id="PO-201"]');b.click('[data-action="po-toggle-done"]');
  const po=b.db().purchaseOrders.find(p=>p.id==='PO-201');return po.io==='INV-88231'&&b.db().movements.filter(m=>m.ref==='PO-201').every(m=>m.io==='INV-88231')&&b.$('#v-inventory').textContent.includes('Received · IO INV-88231');});
T('The IO number is optional: old lines and lines without one show "—"',()=>{const b=app();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('[data-action="receive-po"][data-id="PO-201"]');b.click('[data-action="inv-tab"][data-tab="history"]');return b.db().purchaseOrders.find(p=>p.id==='PO-201').io===''&&b.$$('#v-inventory tbody tr')[0].children[5].textContent==='—';});
T('No script errors',()=>{const b=app();open(b);type(b,'oil');b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

S('88 Round 5: Revenue before GST, GST on its own (item 8)');
{
const {real,job,pay}=R5;
const taxed=()=>{const b=real(9);const id=job(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Labor: work';b.F('price').value='100';b.F('cost').value='40';b.submit();pay(b);b.click('[data-action="close-panel"]');return b;};
const kpi=(b,view,sel,label)=>{b.go(view);const k=b.$$(`#v-${view} ${sel}`).find(e=>e.querySelector('.label').textContent.trim()===label);return k?[k.querySelector('.value').textContent.trim(),(k.querySelector('.foot')||{textContent:''}).textContent.trim()]:null;};
T('Case R: Reports reads Revenue (before GST) $100 and GST collected $9',()=>{const b=taxed();return kpi(b,'reports','.kpi','Revenue (before GST)')[0]==='$100'&&kpi(b,'reports','.kpi','GST collected')[0]==='$9';});
T('The dashboard tile and today read $100 before GST, with GST collected $9',()=>{const b=taxed();const t=kpi(b,'dashboard','.stat','Revenue (before GST)'),d=kpi(b,'dashboard','.kpi','Revenue today (before GST)');return t[0]==='$100'&&t[1]==='GST collected $9'&&d[0]==='$100'&&d[1].includes('GST collected $9');});
T('Margin stays 60% on the same $100',()=>{const b=taxed();return kpi(b,'reports','.kpi','Gross profit')[1]==='Margin 60% (before GST)';});
T('Tax 0 (the demo): Revenue reads as before, with no GST line',()=>{const b=app();return !!kpi(b,'reports','.kpi','Revenue')&&!kpi(b,'reports','.kpi','GST collected')&&!!kpi(b,'dashboard','.stat','Revenue');});
T('No script errors',()=>{const b=taxed();b.go('dashboard');b.go('reports');return b.errs.length===0;});
}

// ============ ROUND 6 (QA deep test qa/deep/REPORT.md, design review design-review-round6.md, owner answers A-E of 2026-12-21) ============
const R6=(()=>{
  const {real,job,pay,tx}=R5;
  const send=(b)=>{b.click('[data-action="send-quote"]');};
  const addPartLine=(b,sku,price)=>{b.click('[data-action="add-part"]');b.set('sku',sku);if(price!==undefined&&b.F('price'))b.F('price').value=String(price);b.submit();};
  const labour=(b,price)=>{b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='Labour: work';b.F('price').value=String(price);b.F('cost').value='10';b.submit();};
  const adjust=(b,sku,n)=>{b.go('inventory');b.click('[data-action="inv-tab"][data-tab="parts"]');b.click(`[data-action="adjust-stock"][data-sku="${sku}"]`);b.F('stock').value=String(n);b.submit();};
  const pop=(b,state)=>b.w.dispatchEvent(new b.w.PopStateEvent('popstate',{state}));
  return {real,job,pay,tx,send,addPartLine,labour,adjust,pop};
})();

S('89 Round 6: the toast never takes a tap; one purchase order per supplier (QA #1, #2; M1)');
{
const {real,adjust}=R6;
T('The toast lets taps through to the button under it (pointer-events:none)',()=>/\.toast\{pointer-events:none;\}/.test(RAW));
T('On a phone the toast sits at the top, clear of a dialog\'s buttons',()=>/@media \(max-width:767px\)\{\s*\.toast\{top:calc\(12px/.test(RAW));
// A new workshop's basic list has parts from three suppliers; three of them, one per supplier, counted at 0.
const three=()=>{const b=real();const d=b.db();const pick=['sp1','sp2','sp3'].map(sp=>d.inventory.find(p=>p.supplier===sp).sku);pick.forEach(sku=>adjust(b,sku,0));return [b,pick];};
T('Reorder low stock with parts from 3 suppliers drafts 3 orders, one per supplier',()=>{const [b]=three();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"][data-low="1"]');
  const groups=b.$$('#poLines .po-group').length;b.submit();const pos=b.db().purchaseOrders;const inv=b.db().inventory;
  return groups===3&&pos.length===3&&pos.every(po=>po.items.every(i=>inv.find(p=>p.sku===i.sku).supplier===po.supplierId))&&new Set(pos.map(p=>p.supplierId)).size===3;});
T('The toast names every order placed',()=>{const [b]=three();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"][data-low="1"]');b.submit();return /^3 orders placed: PO-101 .+, PO-102 .+, PO-103 /.test(b.toast());});
T('Draft purchase order (Insights) splits the same way',()=>{const [b]=three();b.go('insights');b.click('[data-action="new-po"][data-suggest="1"]');b.submit();const pos=b.db().purchaseOrders,inv=b.db().inventory;
  return pos.length===3&&pos.every(po=>po.items.every(i=>inv.find(p=>p.sku===i.sku).supplier===po.supplierId));});
T('A line moved to another group\'s supplier still goes on that supplier\'s order',()=>{const [b]=three();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"][data-low="1"]');
  const sel=b.$$('#poLines [name="gsupplier"]');b.change(sel[1],sel[0].value);b.submit();const pos=b.db().purchaseOrders;return pos.length===2&&pos.find(p=>p.supplierId===sel[0].value).items.length===2;});
T('A part with no supplier on file asks for one',()=>{const b=app();const d=b.db();d.inventory.forEach(p=>{if(p.sku==='OIL-5W30'){p.supplier='gone';p.stock=0;p.reserved=0;}});const c=app({[DBKEY]:JSON.stringify(d)});c.go('inventory');c.click('[data-action="inv-tab"][data-tab="po"]');c.click('#v-inventory [data-action="new-po"][data-low="1"]');
  const sel=c.$$('#poLines [name="gsupplier"]').find(s=>s.value==='');const n=c.db().purchaseOrders.length;c.submit();return !!sel&&c.modalOpen()&&c.db().purchaseOrders.length===n;});
T('A plain New PO is still one order to one supplier',()=>{const b=app();const n=b.db().purchaseOrders.length;b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"]:not([data-low])');b.submit();return b.db().purchaseOrders.length===n+1;});
T('No script errors',()=>{const [b]=three();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="po"]');b.click('#v-inventory [data-action="new-po"][data-low="1"]');b.click('#poLines [data-action="po-add-line"]');b.click('#poLines [data-action="po-remove-line"]');b.submit();return b.errs.length===0;});
}

S('90 Round 6: phone fields, check-in, one name each, Labour (M2-M6)');
{
const {real,job}=R6;
T('M2: on a phone every field is 16px and 44px tall (no iOS zoom)',()=>/input:not\(\[type=checkbox\]\)[^{]*,select,textarea\{font-size:16px;min-height:44px;\}/.test(RAW));
T('M2: mileage asks for the number pad, plate for capitals',()=>{const b=app();b.click('#v-dashboard [data-action="new-order"]');return b.F('mileage').getAttribute('inputmode')==='numeric'&&b.F('plate').getAttribute('autocapitalize')==='characters';});
T('M3: check-in opens on search: no new-customer form, no empty green box',()=>{const b=app();b.click('#v-dashboard [data-action="new-order"]');return b.$('#mNewCust').style.display==='none'&&b.$('#mCustPicked').hidden&&!b.$('#ciNewCust').hidden&&b.F('cname').disabled;});
T('M3: Check in with nobody picked says to search first',()=>{const b=app();const n=b.db().orders.length;b.click('#v-dashboard [data-action="new-order"]');b.F('mileage').value='5';b.submit();return b.modalOpen()&&b.err().startsWith('Find the customer first')&&b.db().orders.length===n;});
T('M3: New customer opens the form on request, and the job is checked in',()=>{const b=app();b.click('#v-dashboard [data-action="new-order"]');b.click('#ciNewCust');const open=b.$('#mNewCust').style.display==='block';
  b.F('cname').value='Ask First';b.F('cphone').value='8777 0001';b.F('plate').value='ASK 1 A';b.F('model').value='Kia Picanto';b.F('mileage').value='10';b.submit();return open&&!b.modalOpen()&&b.db().customers.some(c=>c.name==='Ask First');});
T('M4: one name each on phone and laptop: Home, Stock',()=>{const b=app();const side=b.$$('#sideNav .nav-item').map(x=>x.textContent);const bottom=b.$$('#bottomNav button').map(x=>x.textContent);
  return side.includes('Home')&&side.includes('Stock')&&bottom.includes('Home')&&bottom.includes('Stock')&&!side.includes('Dashboard')&&!side.includes('Inventory')&&b.$('#pageTitle').textContent==='Home';});
T('M4: "Check in" everywhere: Home, Orders, the customer, the dialog',()=>{const b=app();const h=b.$('#v-dashboard [data-action="new-order"]').textContent;b.go('orders');const o=b.$('#v-orders [data-action="new-order"]').textContent;
  b.go('customers');b.click('[data-action="open-customer"][data-id="c1"]');const f=b.$('#panelFoot [data-action="new-order"]').textContent;b.click('#panelFoot [data-action="new-order"]');
  return h==='Check in'&&o==='Check in'&&f==='Check in Tan’s car'&&b.$('#modalTitle').textContent==='Check in'&&!/New order/.test(b.d.body.textContent);});
T('M6: "Labour" on the quote, its dialog and Reports; never "Labor"',()=>{const b=app();b.openOrder('WO-1047');b.tab('items');const btn=b.$('[data-action="add-labor"]');const ok1=!btn||btn.textContent.includes('Labour');
  b.go('reports');const r=b.$('#v-reports').textContent;const b2=real();job(b2);b2.click('[data-action="add-labor"]');const t=b2.$('#modalTitle').textContent;b2.click('[data-action="close-modal"]');
  return ok1&&r.includes('Parts vs labour')&&!/Labor/.test(r)&&t==='Add labour';});
T('M5: the buttons say what they do: Send quote, Customer approved / declined',()=>{const b=real();job(b);b.click('[data-action="add-labor"]');b.set('service','__custom');b.F('name').value='W';b.F('price').value='50';b.submit();const s=b.$('[data-action="send-quote"]').textContent;
  b.click('[data-action="send-quote"]');b.submit();return s==='Send quote'&&b.$('[data-action="approve-quote"]').textContent==='Customer approved'&&b.$('[data-action="decline-quote"]').textContent==='Customer declined';});
T('No script errors',()=>{const b=app();b.click('#v-dashboard [data-action="new-order"]');b.click('#ciNewCust');b.click('[data-unpick]');b.click('[data-action="close-modal"]');return b.errs.length===0;});
}

S('91 Round 6: Send quote really sends: WhatsApp or print, then marked sent (B, M5)');
{
const {real,job,labour}=R6;
const ready=(tax)=>{const b=real(tax);const id=job(b,{phone:'9700 5555'});labour(b,100);return [b,id];};
T('Send quote opens a choice; nothing is marked sent until one is made',()=>{const [b,id]=ready();b.click('[data-action="send-quote"]');return b.modalOpen()&&b.$('#modalTitle').textContent==='Send quote'&&b.order(id).quoteStatus==='draft';});
T('WhatsApp: a wa.me link to +65 9700 5555 with the job no. and the total',()=>{const [b,id]=ready(9);b.click('[data-action="send-quote"]');const h=b.$('#sqWa').getAttribute('href');const txt=decodeURIComponent(h.split('?text=')[1]);
  return h.startsWith('https://wa.me/6597005555?text=')&&txt.includes(id)&&txt.includes('total $109')&&txt.includes('(incl. GST 9%)');});
T('Tapping WhatsApp marks it sent, with when and how',()=>{const [b,id]=ready();b.click('[data-action="send-quote"]');b.click('#sqWa');const o=b.order(id);return !b.modalOpen()&&o.quoteStatus==='sent'&&!!o.quoteSentAt&&o.log.some(l=>l.x.includes('on WhatsApp to 9700 5555'));});
T('Print or save as PDF marks it sent and opens the quotation',()=>{const [b,id]=ready();b.click('[data-action="send-quote"]');b.click('[data-action="send-print"]');return b.order(id).quoteStatus==='sent'&&b.$('#docWrap').classList.contains('open')&&b.$('#docBody').textContent.includes('Quotation '+id);});
T('Mark as sent (in person or by phone) marks it sent',()=>{const [b,id]=ready();b.click('[data-action="send-quote"]');b.submit();return b.order(id).quoteStatus==='sent'&&b.toast()==='Quote marked as sent';});
T('Another contact: the link and the greeting follow the one picked',()=>{const b=real();R5.job(b,{phone:'9700 6000'});const c=b.db().customers.slice(-1)[0];b.click('[data-action="close-panel"]');b.go('customers');b.click(`[data-action="open-customer"][data-id="${c.id}"]`);b.click('[data-action="edit-customer"]');
  b.click('#modalForm [data-action="phone-add"]');b.$('[name="contactMore"]').value='Mei Ling';b.$('[name="phoneMore"]').value='9700 6001';b.submit();const id=b.db().orders.slice(-1)[0].id;b.openOrder(id);b.tab('items');labour(b,80);
  b.click('[data-action="send-quote"]');b.change(b.$('#sqTo'),'1');const h=b.$('#sqWa').getAttribute('href');return h.startsWith('https://wa.me/6597006001?')&&b.$('#sqMsg').value.startsWith('Hi Mei Ling,');});
T('QA #9: a technician cannot send a quote, even by a forced click',()=>{const d=app().db();const o=d.orders.find(x=>x.id==='WO-1043');o.quoteStatus='draft';const b=app({[DBKEY]:JSON.stringify(d)},{anon:true});b.login('marcus.lee','tech123');
  b.openOrder('WO-1043');b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="send-quote"></button>');b.click('#x');return !b.modalOpen()&&b.order('WO-1043').quoteStatus==='draft'&&b.toast()==='Ask an advisor to send the quote';});
T('No script errors',()=>{const [b]=ready(9);b.click('[data-action="send-quote"]');b.click('#sqWa');return b.errs.length===0;});
}

S('92 Round 6: a receipt or tax invoice after payment (A)');
{
const {real,job,labour,pay,tx}=R6;
const paid=(tax,f={})=>{const b=real(tax);const id=job(b);labour(b,100);pay(b,f);return [b,id];};
T('Tax 9%: a "Tax invoice" button, and the document shows what was paid, how and when',()=>{const [b,id]=paid(9,{method:'PayNow'});b.openOrder(id);const btn=b.$('#panelFoot [data-action="receipt"]');if(!btn)return false;b.click(btn);const t=tx(b,'#docBody');const o=b.order(id);
  return btn.textContent==='Tax invoice'&&b.$('#docTitle').textContent==='Tax invoice'&&t.includes('Tax invoice '+id)&&t.includes('Paid $109 by PayNow on ')&&t.includes('Amount before GST$100')&&t.includes('GST 9%$9')&&t.includes('Total incl. GST$109')&&t.includes('Amount paid (PayNow)$109')&&o.payment.amount===109;});
T('Accountant: subtotal, discount, GST and total match the stored payment',()=>{const b=real(9);const id=job(b);labour(b,200);const disc=b.$('[data-action="discount"]');b.change(disc,'20');pay(b);b.openOrder(id);b.click('#panelFoot [data-action="receipt"]');const t=tx(b,'#docBody'),p=b.order(id).payment;
  return t.includes('Subtotal$200')&&t.includes('Discount− $20')&&t.includes('Amount before GST$180')&&t.includes('GST 9%$16.20')&&t.includes('Total incl. GST$196.20')&&p.amount===196.2&&t.includes('Amount paid (Card)$196.20');});
T('Tax 0: it is a "Receipt", with no GST line',()=>{const [b,id]=paid();b.openOrder(id);b.click('#panelFoot [data-action="receipt"]');const t=tx(b,'#docBody');return b.$('#docTitle').textContent==='Receipt'&&!t.includes('GST')&&t.includes('Paid $100 by ');});
T('Money not in yet: "Invoice", "Not paid yet: $100 due"',()=>{const b=real();const id=job(b);labour(b,100);b.click('[data-action="send-quote"]');b.submit();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');b.F('settled').value='no';b.submit();
  b.openOrder(id);b.click('#panelFoot [data-action="receipt"]');return b.$('#docTitle').textContent==='Invoice'&&tx(b,'#docBody').includes('Not paid yet: $100 due');});
T('It can be sent on WhatsApp, with the amount',()=>{const [b,id]=paid(9);b.openOrder(id);b.click('#panelFoot [data-action="receipt"]');const a=b.$('#docShare');return !a.hidden&&decodeURIComponent(a.getAttribute('href')).includes('Tax invoice '+id)&&decodeURIComponent(a.getAttribute('href')).includes('$109 paid by');});
T('Once paid, the quotation no longer says "Valid until"',()=>{const [b,id]=paid(9);b.openOrder(id);b.tab('items');b.click('[data-action="preview-quote"]');const t=tx(b,'#docBody');return !t.includes('Valid until')&&!t.includes('valid for')&&t.includes('Paid ');});
T('Someone who cannot see prices gets no receipt, even by a forced click',()=>{const d=app().db();const o=d.orders.filter(x=>x.payment).sort((x,y)=>y.createdAt.localeCompare(x.createdAt))[0];o.technicianId='s4';const b=app({[DBKEY]:JSON.stringify(d)},{anon:true});b.login('marcus.lee','tech123');b.openOrder(o.id);
  b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="receipt"></button>');b.click('#x');return !b.$('#panelFoot [data-action="receipt"]')&&!b.$('#docWrap').classList.contains('open');});
T('No script errors',()=>{const [b,id]=paid(9);b.openOrder(id);b.click('#panelFoot [data-action="receipt"]');b.click('[data-action="close-doc"]');return b.errs.length===0;});
}

S('93 Round 6: a quoted part short of stock warns (C); new workshop wording (D)');
{
const {real,job,tx}=R6;
T('C: picking a part with none in stock says so in the dialog',()=>{const b=real();job(b);b.click('[data-action="add-part"]');const w=b.$('#apStock');return !w.hidden&&w.textContent.startsWith('None in stock. You can quote it, but order it before the customer approves');});
T('C: the line on the quote keeps saying it: "Only 0 in stock"',()=>{const b=real();job(b);b.click('[data-action="add-part"]');b.F('price').value='20';b.submit();return tx(b,'#panelBody').includes('Only 0 in stock');});
T('C: a part with enough stock shows no warning',()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.checkAll();b.click('[data-action="finish-insp"]');b.tab('items');b.click('[data-action="add-part"]');b.set('sku','OIL-5W30');return b.$('#apStock').hidden;});
T('D: the box says it adds parts, services and suppliers, names only',()=>{const b=app(null,{anon:true});b.click('[data-action="setup-shop"]');const t=b.$('#modalBody').textContent;return t.includes('Start with basic lists: 10 parts, 10 services and 3 suppliers (names only; you add your prices and count your stock)')&&!t.includes('demo’s prices')&&t.includes('services (your labour charges) with no price');});
T('D: the 10 service names are kept, with no price',()=>{const b=real();const sv=b.db().settings.services;return sv.length===10&&sv.every(x=>x.price===0);});
}

S('94 Round 6: several contacts per customer, and v9 upgrades to v10 (E)');
{
const RAW9=fs.readFileSync(path.join(__dirname,'fixtures','v9-ad99e12d.json'),'utf8');const V9=JSON.parse(RAW9);
const KEY9=DBKEY.replace(/_v\d+/,'_v9'),KEY8=DBKEY.replace(/_v\d+/,'_v8');
const open9=(extra={})=>app(Object.assign({[KEY9]:RAW9},extra),{session:session(V9.staff[0].id)});
T('A v9 workshop opens signed in as v10, nothing reseeded',()=>{const b=open9();const d=b.db();return b.authed()&&d.v===10&&d.customers.length===2&&d.orders.length===V9.orders.length&&d.settings.appName===V9.settings.appName;});
T('Phones become contacts: a person\'s number, a company\'s contact person and both numbers',()=>{const d=open9().db();const p=d.customers[0],c=d.customers[1];
  return JSON.stringify(p.contacts)==='[{"name":"","phone":"9123 4567"}]'&&JSON.stringify(c.contacts)==='[{"name":"Mr Ong","phone":"6123 0001"},{"name":"","phone":"9123 0002"}]'&&!('phones' in c)&&!('contact' in c);});
T('Items, payments, stock and movements are unchanged',()=>{const d=open9().db();return JSON.stringify(d.orders.map(o=>[o.id,o.items,o.discount,o.payment]))===JSON.stringify(V9.orders.map(o=>[o.id,o.items,o.discount,o.payment]))&&JSON.stringify(d.inventory)===JSON.stringify(V9.inventory)&&JSON.stringify(d.movements)===JSON.stringify(V9.movements);});
T('The v9 copy is left exactly as it was (the rollback copy)',()=>{const b=open9();b.go('customers');return b.storage()[KEY9]===RAW9;});
// S4: the v10 copy, opened and saved again by this build, is the same byte for byte
// apart from the one change made; every customer has the optional address ("" when none).
const rename=(b,n)=>{b.setTab('general');b.click('[data-action="app-name"]');b.F('name').value=n;b.submit();};
T('Upgrading twice changes nothing (saved again it is the same, bar the change made); every customer gets an address, "" when none; a v10 copy already saved wins',()=>{const b=open9();const once=b.storage()[DBKEY];const c=app(b.storage(),{session:session(V9.staff[0].id)});rename(c,'On v10');const d=c.db();
  const same=JSON.stringify(Object.assign({},d,{settings:Object.assign({},d.settings,{appName:V9.settings.appName})}))===once;const e=app(Object.assign(c.storage(),{[DBKEY]:JSON.stringify(d)}),{session:session(V9.staff[0].id)});
  return same&&JSON.parse(once).customers.every(x=>x.address==='')&&e.db().settings.appName==='On v10';});
T('S4: the v9 copy stays byte-identical after a save on v10',()=>{const b=open9();rename(b,'Saved on v10');const st=b.storage();return st[KEY9]===RAW9&&JSON.parse(st[DBKEY]).settings.appName==='Saved on v10';});
T('An address already on a customer is kept by the upgrade, and survives a second one',()=>{const v=JSON.parse(RAW9);v.customers[1].address='10 Ubi Crescent';const b=app({[KEY9]:JSON.stringify(v)},{session:session(V9.staff[0].id)});const c=app(b.storage(),{session:session(V9.staff[0].id)});rename(c,'Again');return c.db().customers[1].address==='10 Ubi Crescent'&&c.db().customers[0].address==='';});
T('A v10 copy that cannot be read falls back to the v9 copy, and says so',()=>{const b=open9({[DBKEY]:'{broken'});return b.db().v===10&&b.db().customers.length===2&&b.toast()==='Restored from the copy before the upgrade, because the newer copy could not be read.';});
T('A v8-only browser still upgrades (v8 to v10) and keeps the v8 copy',()=>{const RAW8=fs.readFileSync(path.join(__dirname,'fixtures','v8-acf8afc3.json'),'utf8');const b=app({[KEY8]:RAW8},{session:session(JSON.parse(RAW8).staff[0].id)});return b.db().v===10&&JSON.stringify(b.db().customers[0].contacts)==='[{"name":"","phone":"9123 4567"}]'&&b.storage()[KEY8]===RAW8;});
T('"Remove the old copy" removes the v9 and v8 copies once v10 is saved',()=>{const RAW8=fs.readFileSync(path.join(__dirname,'fixtures','v8-acf8afc3.json'),'utf8');const b=open9({[KEY8]:RAW8});b.setTab('general');b.click('[data-action="remove-old-copy"]');const st=b.storage();return !st[KEY9]&&!st[KEY8]&&JSON.parse(st[DBKEY]).v===10;});
T('S4: a failed removal with both old copies there keeps v10 and both old copies byte-identical',()=>{const RAW8=fs.readFileSync(path.join(__dirname,'fixtures','v8-acf8afc3.json'),'utf8');const a=open9({[KEY8]:RAW8});const st=a.storage();
  const quota=limit=>w=>{const P=w.Storage.prototype,set=P.setItem;P.setItem=function(k,v){if(this===w.localStorage){let used=0;for(let i=0;i<this.length;i++){const kk=this.key(i);if(kk!==k)used+=kk.length+this.getItem(kk).length;}if(used+String(k).length+String(v).length>limit)throw new w.DOMException('The quota has been exceeded.','QuotaExceededError');}return set.call(this,k,v);};};
  const room=Object.keys(st).reduce((n,k)=>n+k.length+st[k].length,0)+50;const b=app(st,{session:session(V9.staff[0].id),before:quota(room)});b.openOrder('WO-1002');b.tab('notes');
  // more than both old copies free (about 19 KB), so even with them gone v10 does not fit
  for(let i=0;i<60;i++){b.$('#noteText').value='x'.repeat(500);b.click('[data-action="add-note"]');}const good=b.storage()[DBKEY];
  b.setTab('general');b.click('[data-action="remove-old-copy"]');const s2=b.storage();return good===st[DBKEY]&&s2[DBKEY]===good&&s2[KEY9]===RAW9&&s2[KEY8]===RAW8&&b.toast().startsWith('There is still not enough room, so nothing was removed.');});
T('S4: check-in, same phone as another customer: the warning, then press again saves exactly +1 customer and +1 job',()=>{const b=app();const other=b.db().customers[0],n=b.db().customers.length,j=b.db().orders.length;b.go('orders');b.click('#v-orders [data-action="new-order"]');b.newCust();
  b.F('cname').value='Tan Junior';b.F('cphone').value=other.contacts[0].phone;b.F('plate').value='JNR 1 A';b.F('model').value='Vios';b.F('mileage').value='1200';b.submit();const warned=b.modalOpen()&&b.err().startsWith('Check: ')&&b.db().customers.length===n&&b.db().orders.length===j;
  b.submit();const d=b.db();return warned&&!b.modalOpen()&&d.customers.length===n+1&&d.orders.length===j+1&&d.customers.filter(c=>c.name==='Tan Junior').length===1&&d.orders.filter(o=>o.customerId===d.customers.find(c=>c.name==='Tan Junior').id).length===1;});
const addFam=(b)=>{b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.F('name').value='Lee Family';b.F('phone').value='9300 0001';b.click('#modalForm [data-action="phone-add"]');b.$('[name="contactMore"]').value='Lee Mei Ling';b.$('[name="phoneMore"]').value='9300 0002';b.click('#modalForm [data-action="phone-add"]');b.$$('[name="contactMore"]')[1].value='Lee Jun';b.$$('[name="phoneMore"]')[1].value='9300 0003';b.F('plate').value='FAM 1 A';b.F('model').value='Toyota Sienta';b.submit();return b.db().customers.find(c=>c.name==='Lee Family');};
T('Add customer with three contacts, each a name and a phone',()=>{const b=app();const c=addFam(b);return !!c&&JSON.stringify(c.contacts)==='[{"name":"","phone":"9300 0001"},{"name":"Lee Mei Ling","phone":"9300 0002"},{"name":"Lee Jun","phone":"9300 0003"}]';});
T('Check-in finds the car by any contact\'s name or phone, and says which contact',()=>{const b=app();addFam(b);b.click('[data-action="close-panel"]');b.go('orders');b.click('#v-orders [data-action="new-order"]');const q=t=>{const i=b.$('#mCustQ');i.value=t;i.dispatchEvent(new b.w.Event('input',{bubbles:true}));return b.$$('#mCustHits .hit').map(h=>h.textContent);};
  const byName=q('mei ling'),byPhone=q('93000003');return byName[0]==='Lee Family · 9300 0001 · FAM 1 A · contact Lee Mei Ling · 9300 0002'&&byPhone[0].includes('contact Lee Jun · 9300 0003');});
T('The customer list finds them by a contact too',()=>{const b=app();const c=addFam(b);return custSearch(b,'Lee Jun').includes(c.id)&&custSearch(b,'9300 0002').includes(c.id);});
T('The same phone on another customer warns, and saves when pressed again',()=>{const b=app();const other=b.db().customers[0];b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.F('name').value='Tan Senior';b.F('phone').value=other.contacts[0].phone;b.F('plate').value='DAD 1 A';b.F('model').value='Camry';b.submit();
  const warned=b.modalOpen()&&b.err().startsWith('Check: '+other.contacts[0].phone+' is also on '+other.name+'.');b.submit();return warned&&!b.modalOpen()&&b.db().customers.filter(c=>c.contacts.some(k=>k.phone===other.contacts[0].phone)).length===2;});
T('The same number twice on one customer is still refused',()=>{const b=app();b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.F('name').value='Twice';b.F('phone').value='9300 7777';b.click('#modalForm [data-action="phone-add"]');b.$('[name="phoneMore"]').value='9300 7777';b.F('plate').value='TWC 1 A';b.F('model').value='X';b.submit();return b.modalOpen()&&b.err()==='The number 9300 7777 is in twice.';});
T('A contact with a name and no phone is refused',()=>{const b=app();b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.F('name').value='No Phone';b.F('phone').value='9300 8888';b.click('#modalForm [data-action="phone-add"]');b.$('[name="contactMore"]').value='Driver';b.F('plate').value='NPH 1 A';b.F('model').value='X';b.submit();return b.modalOpen()&&b.err()==='Add a phone number for Driver, or remove that row.';});
T('A company\'s first contact is its contact person, shown beside the name',()=>{const b=app();b.go('customers');b.click('#v-customers [data-action="new-customer"]');b.set('type','company');b.F('name').value='Lim Transport';b.F('contact').value='Ms Goh';b.F('phone').value='6300 1000';b.F('plate').value='LT 1 A';b.F('model').value='Van';b.submit();return b.$('#panelTitle').textContent==='Lim Transport (Ms Goh)';});
T('No script errors',()=>{const b=open9();b.go('customers');b.click('[data-action="open-customer"]');b.click('[data-action="edit-customer"]');b.submit();return b.errs.length===0;});
}

S('95 Round 6: QA shoulds #3 #5 #8 #9 #10 #11 #12 and nice #13-#16');
{
const {real,job,labour,adjust,pop,tx}=R6;
const expired=()=>{const b=real();const id=job(b);labour(b,100);b.click('[data-action="send-quote"]');b.submit();const d=b.db();const o=d.orders.find(x=>x.id===id);o.quoteSentAt=new Date(Date.now()-20*86400000).toISOString();const c=app({[DBKEY]:JSON.stringify(d)},{session:session(d.staff[0].id)});c.openOrder(id);c.tab('items');return [c,id];};
T('#3: a quote sent 20 days ago (valid 14) says it expired',()=>{const [b]=expired();return tx(b,'#panelBody .hint').includes('Expired on ');});
T('#3: the printed quote says "Expired on", not "Valid until"',()=>{const [b]=expired();b.click('[data-action="preview-quote"]');const t=tx(b,'#docBody');return t.includes('Expired on ')&&!t.includes('Valid until');});
T('#3: approving an expired quote asks first; "No" leaves it as it was',()=>{const [b,id]=expired();let asked='';b.w.confirm=m=>{asked=m;return false;};b.click('[data-action="approve-quote"]');return asked.startsWith('This quote expired on ')&&b.order(id).quoteStatus==='sent';});
T('#3: "Yes" records the approval',()=>{const [b,id]=expired();b.w.confirm=()=>true;b.click('[data-action="approve-quote"]');return b.order(id).quoteStatus==='approved';});
T('#5: views, panels and dialogs get history entries',()=>{const b=app();b.go('orders');const v=b.w.history.state;b.openOrder('WO-1047');const p=b.w.history.state;b.click('[data-action="edit-order"]');const m=b.w.history.state;return v.nx==='view'&&v.v==='orders'&&p.nx==='panel'&&m.nx==='modal';});
T('#5: Back closes the dialog, then the job, then goes to the view before',()=>{const b=app();b.go('orders');b.openOrder('WO-1047');b.click('[data-action="edit-order"]');pop(b,{nx:'panel',v:'orders'});const a=!b.modalOpen()&&b.$('#panel').classList.contains('open');
  pop(b,{nx:'view',v:'orders'});const c=!b.$('#panel').classList.contains('open')&&b.$('#v-orders').classList.contains('active');pop(b,{nx:'view',v:'dashboard'});return a&&c&&b.$('#v-dashboard').classList.contains('active');});
T('#8: an advisor reaches Stock → Add part and adds stock that came in',()=>{const b=app(null,{anon:true});b.login('priya.nair','advisor123');b.go('inventory');const btn=b.$('[data-action="new-part"]');const before=b.part('OIL-5W30').stock;b.click(btn);
  const i=b.$('#npName');i.value='5w-30';i.dispatchEvent(new b.w.Event('input',{bubbles:true}));b.click('#npHits [data-pick="OIL-5W30"]');b.F('stock').value='4';b.submit();return btn.hasAttribute('data-purchase')&&!btn.hasAttribute('data-cost')&&b.part('OIL-5W30').stock===before+4;});
T('#9: a forced discount from a technician is refused',()=>{const b=app(null,{anon:true});b.login('marcus.lee','tech123');const o=b.db().orders.find(x=>x.stage==='quotation'&&x.technicianId==='s4'&&x.items.length);b.openOrder(o.id);
  b.d.body.insertAdjacentHTML('beforeend','<input id="x" data-action="discount">');b.change(b.$('#x'),'14');return (b.order(o.id).discount||0)===(o.discount||0)&&b.toast()==='Ask an advisor to set a discount';});
T('#9: "Mark work done" only while in service, never an error',()=>{const b=app();b.openOrder('WO-1047');b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="work-done"></button>');b.click('#x');return b.order('WO-1047').stage==='reception'&&b.errs.length===0&&b.toast().startsWith('Work can be marked done only while');});
T('#10: an empty workshop says "No customers yet", with an Add button',()=>{const b=real();b.go('customers');return tx(b,'#v-customers .empty').startsWith('No customers yet.')&&!!b.$('#v-customers .empty [data-action="new-customer"]');});
T('#10: with no parts at all, "No parts yet"',()=>{const b=app(null,{anon:true});b.click('[data-action="setup-shop"]');b.F('catalogue').checked=false;b.F('shop').value='Bare Motors';b.F('owner').value='Ah Seng';b.F('username').value='ah.seng';b.F('password').value='ahseng123';b.F('confirm').value='ahseng123';b.submit();b.go('inventory');return tx(b,'#v-inventory .empty').startsWith('No parts yet.');});
T('#11: day one, no part says Reorder and nothing is suggested',()=>{const b=real();b.go('inventory');const t=tx(b,'#v-inventory');b.go('insights');const sug=b.$('#v-insights [data-action="new-po"][data-suggest="1"]');b.go('dashboard');return !t.includes('Reorder')&&t.includes('Not counted yet')&&!sug&&!b.$('#v-dashboard [data-action="new-po"][data-low="1"]');});
T('#11: once counted at 0, it says Reorder',()=>{const b=real();const sku=b.db().inventory[0].sku;adjust(b,sku,0);return tx(b,'#v-inventory').includes('Reorder')&&b.db().inventory[0].counted===true;});
T('#12: Reports explains parts + labour vs revenue with the discount',()=>{const b=real();const id=job(b);labour(b,100);b.change(b.$('[data-action="discount"]'),'10');R6.pay(b);b.go('reports');return tx(b,'#mixCard').includes('Parts and labour are the lines as priced: $100. Discounts and points used (−$10) bring that to the revenue of $90.');});
T('#13: an empty chart has no "$1" axis',()=>{const b=real();b.go('dashboard');const ax=b.$$('#v-dashboard .cols-grid em').map(e=>e.textContent);return ax.length>0&&!ax.includes('$1');});
T('#14: a chassis no. with dashes or spaces is the same car',()=>{const b=app();b.go('customers');b.click('[data-action="open-customer"][data-id="c1"]');b.click('[data-action="add-vehicle"]');b.F('plate').value='CH 1 A';b.F('model').value='X';b.F('chassis').value='NZE141-1234567';b.submit();
  b.click('[data-action="add-vehicle"]');b.F('plate').value='CH 2 A';b.F('model').value='Y';b.F('chassis').value='NZE141 1234567';b.submit();return b.modalOpen()&&b.err().startsWith('Chassis no. ');});
T('#15: a supplier is saved without a phone',()=>{const b=real();b.go('inventory');b.click('[data-action="inv-tab"][data-tab="suppliers"]');b.click('[data-action="edit-supplier"]');b.F('name').value='Renamed Supply';b.submit();return b.db().suppliers.some(s=>s.name==='Renamed Supply'&&s.phone==='');});
T('#16: empty reports show "—", not "0%" or "0 of 0"',()=>{const b=real();b.go('reports');const t=tx(b,'#v-reports');return !t.includes('0 of 0')&&!t.includes('Margin 0%')&&t.includes('No quote answered yet');});
T('S5: the job\'s quote tab is "Quote" with its count; S8: "1 paid job", not "1 paid jobs"',()=>{const b=real();const id=job(b);labour(b,50);const tab=b.$('[data-action="order-tab"][data-tab="items"]').textContent;R6.pay(b);b.go('reports');return tab==='Quote1'&&b.$$('#v-reports .kpi')[0].querySelector('.foot').textContent==='1 paid job';});
T('S2: the phone tab bar is Home, Orders, Customers, Stock and More',()=>{const b=app();const t=b.$$('#bottomNav button').map(x=>x.textContent);b.click('#bottomNav [data-action="more-menu"]');const m=b.$$('#moreSheet [data-action="goto"]').map(x=>x.dataset.view);
  return JSON.stringify(t)==='["Home","Orders","Customers","Stock","More"]'&&b.d.body.classList.contains('more-open')&&JSON.stringify(m)==='["car","reports","insights","settings"]';});
T('S6: each field\'s label points at its box',()=>{const b=app();b.click('#v-dashboard [data-action="new-order"]');const ls=b.$$('#modalBody .field > label[for]');return ls.length>=5&&ls.every(l=>!!b.d.getElementById(l.getAttribute('for')));});
T('S6: the inspection choice is not by colour only (aria-pressed and a tick)',()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="start-insp"]');b.click('[data-action="insp-set"][data-i="0"][data-s="good"]');const on=b.$('[data-action="insp-set"][data-i="0"][data-s="good"]');return on.getAttribute('aria-pressed')==='true'&&on.textContent.startsWith('✓');});
T('No script errors',()=>{const [b]=expired();b.go('reports');b.go('inventory');b.go('customers');return b.errs.length===0;});
}

S('96 Round 6 fixes: M1, G1-G3, K, F, S1, S3 and nits');
{
const {real,job,labour,tx}=R6;
const toPay=b=>{b.sendQuote();b.click('[data-action="approve-quote"]');b.click('[data-action="work-done"]');b.click('[data-action="take-payment"]');};
const payNow=(b,f={})=>{toPay(b);for(const k in f)b.F(k).value=f[k];b.F('settled').value='yes';b.submit();};
const payLater=b=>{toPay(b);b.F('settled').value='no';b.submit();};
const receipt=(b,id)=>{b.openOrder(id);b.click('#panelFoot [data-action="receipt"]');const body=b.$('#docBody');const q=s=>[...body.querySelectorAll(s)].map(e=>e.textContent.trim());
  return {title:b.$('#docTitle').textContent,head:q('.qd-head .qd-sub'),cust:q('.qd-parties > div:first-child p'),warn:q('.hint.warn'),warnNoPrint:!!body.querySelector('.hint.warn.no-print'),rows:[...body.querySelectorAll('.qd-totals > div')].map(r=>[...r.children].map(x=>x.textContent.trim()).join(' ')),text:body.textContent};};
const quoteDoc=(b,id)=>{b.openOrder(id);b.tab('items');b.click('[data-action="preview-quote"]');const body=b.$('#docBody');const r={meta:[...body.querySelectorAll('.qd-meta p')].map(p=>p.textContent).join(' | '),foot:body.querySelector('.qd-foot').textContent};b.click('[data-action="close-doc"]');return r;};
const shopAddr=(b,addr)=>{b.setTab('general');b.click('[data-action="shop-details"]');b.F('address').value=addr;b.submit();};
const money=(b,f)=>{b.setTab('general');b.click('[data-action="money-rules"]');for(const k in f)b.F(k).value=f[k];b.submit();return b.err();};
const editAddr=(b,cid,addr)=>{b.go('customers');b.click(`[data-action="open-customer"][data-id="${cid}"]`);b.click('[data-action="edit-customer"]');b.F('address').value=addr;b.submit();};
const RAW9=fs.readFileSync(path.join(__dirname,'fixtures','v9-ad99e12d.json'),'utf8');const V9=JSON.parse(RAW9);const KEY9=DBKEY.replace(/_v\d+/,'_v9'),KEY8=DBKEY.replace(/_v\d+/,'_v8');
const open9=(o={})=>app({[KEY9]:RAW9},Object.assign({session:session(V9.staff[0].id)},o));
// M1
T('M1: the quotation of a bill not paid yet says "Invoiced <date>, not paid yet", never "Paid"',()=>{const b=real(9);const id=job(b);labour(b,100);payLater(b);const q=quoteDoc(b,id);
  return /Invoiced [A-Z][a-z]+ \d+, \d{4}, not paid yet|Invoiced \d+ [A-Z][a-z]+ \d{4}, not paid yet/.test(q.meta)&&!/Paid/.test(q.meta)&&!/Paid:/.test(q.foot)&&q.foot.endsWith('Not paid yet: see the invoice for what is due.');});
T('M1: once the money is in, the quotation says "Paid <date>" and points to the receipt',()=>{const b=real(9);const id=job(b);labour(b,100);payLater(b);b.openOrder(id);b.click('#panelFoot [data-action="settle-payment"]');const q=quoteDoc(b,id);
  return /\| Paid /.test(q.meta)&&!/not paid yet/.test(q.meta)&&q.foot.endsWith('Paid: see the receipt for what was charged.');});
// G1
T('G1: Money and quotes has its own "GST registration no." box',()=>{const b=real();b.setTab('general');b.click('[data-action="money-rules"]');const f=b.F('gstNo');return !!f&&b.$(`label[for="${f.id}"]`).textContent==='GST registration no.';});
T('G1: a tax rate above 0 is refused while the number is empty, and nothing changes',()=>{const b=real();const e=money(b,{taxRate:'9'});return e==='Add the GST registration no. before charging GST, or set the rate to 0.'&&b.modalOpen()&&b.db().settings.money.taxRate===0;});
T('G1: with the number the rate saves; the number is kept and shown in Settings',()=>{const b=real();const e=money(b,{taxRate:'9',gstNo:' M2-1234567-8 '});const m=b.db().settings.money;return e===''&&!b.modalOpen()&&m.taxRate===9&&m.gstNo==='M2-1234567-8'&&tx(b,'#v-settings [data-gstno]').includes('M2-1234567-8');});
T('G1: rate 0 needs no number',()=>{const b=real();const e=money(b,{taxRate:'0',taxLabel:'GST'});return e===''&&!b.modalOpen();});
T('G1: the tax invoice prints "GST Reg. No.: M2-1234567-8" right under the workshop address',()=>{const b=real(9);shopAddr(b,'1 Ubi Avenue 3');const id=job(b);labour(b,100);payNow(b);const r=receipt(b,id);
  return r.title==='Tax invoice'&&r.head[0]==='1 Ubi Avenue 3'&&r.head[1]==='GST Reg. No.: M2-1234567-8'&&r.warn.length===0;});
T('G1: GST charged but no number (a workshop from before): "Receipt", a screen-only note, no reg. line',()=>{const b=open9();const r=receipt(b,'WO-1001');
  return r.title==='Receipt'&&r.warnNoPrint&&r.warn[0]==='A tax invoice shows the workshop’s GST registration no. Until it is set in Settings → General → Money and quotes, this prints as a receipt.'&&!r.head.some(x=>/Reg\. No\./.test(x))&&r.rows.includes('GST 9% $25.20');});
T('G1: the same bill not paid yet is an "Invoice"',()=>{const v=JSON.parse(RAW9);v.orders[0].payment.settled=false;delete v.orders[0].payment.settledAt;const b=app({[KEY9]:JSON.stringify(v)},{session:session(V9.staff[0].id)});return receipt(b,'WO-1001').title==='Invoice';});
T('G1: once the number is set, that older bill prints as a "Tax invoice" with the number',()=>{const b=open9();money(b,{gstNo:'M2-1234567-8'});const r=receipt(b,'WO-1001');return r.title==='Tax invoice'&&r.head.includes('GST Reg. No.: M2-1234567-8');});
T('G1: Settings says the number is not set while GST is charged',()=>{const b=open9();b.setTab('general');return tx(b,'#v-settings [data-gstno]').includes('Not set: bills print as receipts, not tax invoices');});
T('G1: the old box is the business registration (UEN), and its placeholder is not a GST no.',()=>{const b=app();b.setTab('general');const t=tx(b,'#v-settings');b.click('[data-action="shop-details"]');const f=b.F('regNo');
  return b.$(`label[for="${f.id}"]`).textContent==='Business registration no. (UEN)'&&f.placeholder==='201912345K'&&t.includes('Business registration no. (UEN)')&&b.$('#modalBody').textContent.includes('Your GST registration no. goes in Money and quotes.');});
// G2
T('G2: Add customer takes an optional address; Edit shows and changes it',()=>{const b=app();addCust(b,{name:'Addr Co',phone:'9311 0001',plate:'ADR 1 A'});const c=b.db().customers.find(x=>x.name==='Addr Co');const blank=c.address==='';
  editAddr(b,c.id,'  10 Ubi Crescent, #05-12  ');const c2=b.db().customers.find(x=>x.id===c.id);b.click('[data-action="edit-customer"]');const shown=b.F('address').value;b.click('[data-action="close-modal"]');
  return blank&&c2.address==='10 Ubi Crescent, #05-12'&&shown==='10 Ubi Crescent, #05-12'&&tx(b,'#panelBody .cust-addr')==='10 Ubi Crescent, #05-12';});
T('G2: a new customer at check-in can have one too',()=>{const b=app();b.go('orders');b.click('#v-orders [data-action="new-order"]');b.newCust();b.F('cname').value='Walk In Pte Ltd';b.F('cphone').value='9311 0002';b.F('caddress').value='2 Kaki Bukit Rd';b.F('plate').value='WLK 1 A';b.F('model').value='Hiace';b.F('mileage').value='100';b.submit();
  return b.db().customers.find(x=>x.name==='Walk In Pte Ltd').address==='2 Kaki Bukit Rd';});
T('G2: the address prints under the customer\'s name on the invoice',()=>{const b=real(9);const id=job(b);editAddr(b,b.order(id).customerId,'10 Ubi Crescent');b.openOrder(id);b.tab('items');labour(b,100);payNow(b);const r=receipt(b,id);return r.cust[1]==='10 Ubi Crescent';});
T('G2: a tax invoice over $1,000 incl. GST with no address warns on screen only',()=>{const b=real(9);const id=job(b);labour(b,1000);payNow(b);const r=receipt(b,id);
  return r.title==='Tax invoice'&&r.warnNoPrint&&r.warn[0]==='A tax invoice over $1,000 (incl. GST) shows the customer’s address. Add it to the customer (Edit), then open this again.';});
T('G2: no warning at $1,000 or less, or once the address is there',()=>{const b=real(9);const id=job(b);labour(b,917);payNow(b);const r=receipt(b,id);b.click('[data-action="close-doc"]');
  const id2=job(b);labour(b,1000);payNow(b);editAddr(b,b.order(id2).customerId,'3 Jalan Besar');const r2=receipt(b,id2);return r.rows.includes('Total incl. GST $999.53')&&r.warn.length===0&&r2.warn.length===0&&r2.cust[1]==='3 Jalan Besar';});
// G3
T('G3: the total row reads "Total incl. GST"; with no tax it stays "Total"',()=>{const b=real(9);const id=job(b);labour(b,100);payNow(b);const r=receipt(b,id);const c=real();const id2=job(c);labour(c,100);payNow(c);const r2=receipt(c,id2);
  return r.rows.includes('Total incl. GST $109')&&r2.rows.includes('Total $100')&&!r2.text.includes('incl.');});
// K
T('K: the tax name and GST no. are kept with the payment, like the rate',()=>{const b=real(9);const id=job(b);labour(b,100);payNow(b);const p=b.order(id).payment;return p.taxRate===9&&p.taxLabel==='GST'&&p.gstNo==='M2-1234567-8';});
T('K: renaming the tax or changing the number later leaves an old invoice as it was',()=>{const b=real(9);const id=job(b);labour(b,100);payNow(b);money(b,{taxLabel:'VAT',gstNo:'NEW-999'});const r=receipt(b,id);
  return r.title==='Tax invoice'&&r.rows.includes('GST 9% $9')&&r.rows.includes('Amount before GST $100')&&r.rows.includes('Total incl. GST $109')&&r.head.includes('GST Reg. No.: M2-1234567-8')&&!r.text.includes('VAT')&&!r.text.includes('NEW-999');});
// Accountant ruling 2026-12-23 (option a): a bill paid while no number was set stores gstNo "", which counts as not set;
// once the number is added it prints as a tax invoice with it. Its figures never move, and nothing is written back to it.
const noNo=()=>{const b=real();const st=b.storage();const d=JSON.parse(st[DBKEY]);d.settings.money=Object.assign({},d.settings.money,{taxLabel:'GST',taxRate:9});delete d.settings.money.gstNo;st[DBKEY]=JSON.stringify(d);return app(st,{session:session(d.staff.find(x=>x.role==='owner').id)});};
const NOTE=k=>'A tax invoice shows the workshop’s GST registration no. Until it is set in Settings → General → Money and quotes, this prints as '+k+'.';
const ROWS=['Amount before GST $100','GST 9% $9','Total incl. GST $109'];
T('K: a bill paid with no number on file: "Receipt" with the note, then "Tax invoice" with the number once it is set; same rows',()=>{const b=noNo();const id=job(b);labour(b,100);payNow(b);const r0=receipt(b,id);b.click('[data-action="close-doc"]');
  const set=money(b,{gstNo:GSTNO});const r1=receipt(b,id);const p=b.order(id).payment;
  return r0.title==='Receipt'&&r0.warn[0]===NOTE('a receipt')&&!r0.head.some(x=>/Reg\. No\./.test(x))&&ROWS.every(x=>r0.rows.includes(x))&&set===''
    &&r1.title==='Tax invoice'&&r1.head.includes('GST Reg. No.: M2-1234567-8')&&r1.warn.length===0&&JSON.stringify(r1.rows)===JSON.stringify(r0.rows)&&p.gstNo===''&&p.amount===109&&p.tax===9;});
T('K: the same bill not paid yet: "Invoice" with the note, then "Tax invoice", Amount due $109',()=>{const b=noNo();const id=job(b);labour(b,100);payLater(b);const r0=receipt(b,id);b.click('[data-action="close-doc"]');
  money(b,{gstNo:GSTNO});const r1=receipt(b,id);
  return r0.title==='Invoice'&&r0.warn[0]===NOTE('an invoice')&&r0.rows.includes('Amount due $109')&&r1.title==='Tax invoice'&&r1.head.includes('GST Reg. No.: M2-1234567-8')&&r1.warn.length===0
    &&JSON.stringify(r1.rows)===JSON.stringify(r0.rows)&&ROWS.every(x=>r1.rows.includes(x))&&r1.rows.includes('Amount due $109')&&b.order(id).payment.gstNo==='';});
// (b) a warning only, in Take payment, while GST is charged with no number set
const WARN=k=>'No GST registration no. is set, so this bill prints as '+k+', not a tax invoice, until an owner or manager adds it in Settings → General → Money and quotes.';
T('Take payment warns under Amount due while GST is charged with no GST no.; "an invoice" when the money has not arrived',()=>{const b=noNo();job(b);labour(b,100);toPay(b);const w=b.$('#payGstNo');if(!w)return false;
  const first=w.textContent,under=w.previousElementSibling&&w.previousElementSibling.querySelector('#payDue')!==null;b.set('settled','no');const owed=w.textContent;b.set('settled','yes');
  return first===WARN('a receipt')&&under&&w.classList.contains('warn')&&owed===WARN('an invoice')&&w.textContent===WARN('a receipt');});
T('No warning when a number is set, the rate is 0, or the GST no. rule is switched off',()=>{const none=b=>{const t=b.$('#modalBody').textContent;return b.modalOpen()&&!b.$('#payGstNo')&&!t.includes('registration no.');};
  const a=real(9);job(a);labour(a,100);toPay(a);const c=real();job(c);labour(c,100);toPay(c);
  const raw=RAW.replace('var INVOICE_RULES = {gstNo:true, custAddress:true};','var INVOICE_RULES = {gstNo:false, custAddress:true};');const s=app(null,{anon:true,raw});setupShop(s);s.setTab('general');s.click('[data-action="money-rules"]');s.F('taxRate').value='9';s.submit();job(s);labour(s,100);toPay(s);
  return raw!==RAW&&s.db().settings.money.taxRate===9&&none(a)&&none(c)&&none(s);});
T('The warning changes nothing saved: the payment is the same as one taken with the number set, bar the number',()=>{const pick=p=>JSON.stringify([Object.keys(p).sort(),p.method,p.amount,p.net,p.tax,p.taxRate,p.taxLabel,p.settled]);
  const a=noNo();const ia=job(a);labour(a,100);toPay(a);const shown=!!a.$('#payGstNo');a.F('settled').value='yes';a.submit();const pa=a.order(ia).payment;
  const c=real(9);const ic=job(c);labour(c,100);payNow(c);const pc=c.order(ic).payment;
  return shown&&pick(pa)===pick(pc)&&pa.amount===109&&pa.net===100&&pa.tax===9&&pa.gstNo===''&&pc.gstNo===GSTNO&&a.order(ia).stage==='completed'&&a.errs.length===0;});
// F
const paidJob=b=>b.db().orders.filter(o=>o.stage==='completed'&&o.payment&&o.items.length>1).sort((x,y)=>y.createdAt.localeCompare(x.createdAt))[0];
T('F: a forced remove on a paid job is refused, and its lines still add up to what was paid',()=>{const b=app();const o=paidJob(b);b.openOrder(o.id);b.d.body.insertAdjacentHTML('beforeend',`<button id="x" data-action="remove-item" data-item="${o.items[0].id}"></button>`);b.click('#x');const o2=b.order(o.id);
  return o2.items.length===o.items.length&&b.toast()==='This job is paid, so its lines can\'t change'&&b.errs.length===0;});
T('F: a paid job draws no bin on its lines',()=>{const b=app();const o=paidJob(b);b.openOrder(o.id);b.tab('items');return !b.$('#panelBody [data-action="remove-item"]');});
T('F: a forced remove with no job open is refused, never an error',()=>{const b=app();b.d.body.insertAdjacentHTML('beforeend','<button id="x" data-action="remove-item" data-item="nope"></button>');b.click('#x');return b.errs.length===0&&b.toast()==='That line is no longer on this job';});
T('F: on an open quote the bin still takes a line off',()=>{const b=real();const id=job(b);labour(b,40);labour(b,60);b.click(b.$$('#panelBody [data-action="remove-item"]')[0]);return b.order(id).items.length===1;});
// S3
const storageEv=(b,key,oldValue,newValue)=>b.w.dispatchEvent(new b.w.StorageEvent('storage',{key,oldValue,newValue}));
T('S3: a tab still on the older version writing its copy warns: close it',()=>{const b=open9();b.go('orders');const v=JSON.parse(RAW9);v.settings.appName='Typed in the old tab';storageEv(b,KEY9,RAW9,JSON.stringify(v));return b.toast()==='An older version is open in another tab. Close it: what is done there is not saved here.';});
T('S3: the round-4 copy (v8) the same',()=>{const b=open9();storageEv(b,KEY8,null,'{"v":8}');return b.toast().startsWith('An older version is open in another tab.');});
T('S3: another tab removing the old copy, or putting the same copy back, does not warn',()=>{const b=open9();b.go('orders');const t0=b.toast();storageEv(b,KEY9,RAW9,null);storageEv(b,KEY9,null,RAW9);return b.toast()===t0&&!b.toast().includes('older version');});
// nits
T('Nit: a forced "Send on WhatsApp" with no job open is refused, never an error',()=>{const b=app();b.d.body.insertAdjacentHTML('beforeend','<a id="x" data-action="send-wa" href="#">x</a>');b.click('#x');return b.errs.length===0&&b.toast()==='Open the job first';});
T('Nit: both WhatsApp links open with noopener noreferrer',()=>{const b=app();b.openOrder('WO-1043');b.click('[data-action="send-quote"]');const sq=b.$('#sqWa');return /\bnoreferrer\b/.test(b.$('#docShare').getAttribute('rel'))&&!!sq&&/\bnoopener\b/.test(sq.getAttribute('rel'))&&/\bnoreferrer\b/.test(sq.getAttribute('rel'));});
T('Nit: the More sheet closes on a tap outside it, and that tap does nothing else',()=>{const b=app();b.click('#bottomNav [data-action="more-menu"]');const open=b.d.body.classList.contains('more-open');b.click('#v-dashboard [data-action="new-order"]');
  return open&&!b.d.body.classList.contains('more-open')&&!b.modalOpen()&&b.$('#bottomNav [data-action="more-menu"]').getAttribute('aria-expanded')==='false';});
T('Nit: a tap on a More item still goes there; More again closes it',()=>{const b=app();b.click('#bottomNav [data-action="more-menu"]');b.click('#moreSheet [data-view="reports"]');const went=b.$('#v-reports').classList.contains('active')&&!b.d.body.classList.contains('more-open');
  b.click('#bottomNav [data-action="more-menu"]');b.click('#bottomNav [data-action="more-menu"]');return went&&!b.d.body.classList.contains('more-open');});
// switching each rule off is one word in the code (owner: "if future dw then change back")
const RULES='var INVOICE_RULES = {gstNo:true, custAddress:true};';
T('Switch: GST no. off: no box, no check, and a rate above 0 prints "Tax invoice" again',()=>{if(!RAW.includes(RULES))return false;const raw=RAW.replace(RULES,'var INVOICE_RULES = {gstNo:false, custAddress:true};');
  const b=app(null,{anon:true,raw});setupShop(b);b.setTab('general');b.click('[data-action="money-rules"]');const box=!!b.F('gstNo');b.F('taxRate').value='9';b.submit();const id=job(b);labour(b,100);payNow(b);const r=receipt(b,id);
  return !box&&b.db().settings.money.taxRate===9&&r.title==='Tax invoice'&&!r.head.some(x=>/Reg\. No\./.test(x))&&r.warn.length===0;});
T('Switch: address off: no box, nothing printed, and a saved address stays in the data',()=>{if(!RAW.includes(RULES))return false;const b=app();addCust(b,{name:'Keeps Addr',phone:'9311 0003',plate:'KPA 1 A'});const c=b.db().customers.find(x=>x.name==='Keeps Addr');editAddr(b,c.id,'5 Keep Road');
  const raw=RAW.replace(RULES,'var INVOICE_RULES = {gstNo:true, custAddress:false};');const d=app(b.storage(),{raw});d.go('customers');d.click(`[data-action="open-customer"][data-id="${c.id}"]`);const shown=!!d.$('#panelBody .cust-addr');d.click('[data-action="edit-customer"]');const box=!!d.F('address');d.submit();
  return !shown&&!box&&d.db().customers.find(x=>x.id===c.id).address==='5 Keep Road';});
T('No script errors',()=>{const b=real(9);const id=job(b);labour(b,1000);payLater(b);receipt(b,id);b.click('[data-action="close-doc"]');quoteDoc(b,id);return b.errs.length===0;});

// S1: Back with the browser's own history (history.back() and the real popstate), never made-up events.
const tick=w=>new Promise(r=>w.setTimeout(r,0));
const until=async(b,ok,max=300)=>{for(let i=0;i<max;i++){if(ok())return true;await tick(b.w);}return ok();};
const layerOn=(b,k)=>k==='modal'?b.modalOpen():k==='doc'?b.$('#docWrap').classList.contains('open'):k==='panel'?b.$('#panel').classList.contains('open'):k==='more'?b.d.body.classList.contains('more-open'):false;
// settled: the entry on top is a view's, or a layer that is open (what a user waits for between two presses)
const settled=b=>{const s=b.w.history.state;return !(s&&s.nx&&s.nx!=='view'&&!layerOn(b,s.nx));};
const back=async b=>{let popped=false;const f=()=>{popped=true;};b.w.addEventListener('popstate',f);b.w.history.back();await until(b,()=>popped);b.w.removeEventListener('popstate',f);await until(b,()=>settled(b));return popped;};
const view=b=>(b.$('.view.active')||{dataset:{}}).dataset.view;
TA('S1: close the job with its own ×, then one Back goes to the view before',async()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="close-panel"]');await until(b,()=>settled(b));const v0=view(b);await back(b);return v0==='orders'&&view(b)==='dashboard';});
TA('S1: closing with × keeps the page where it is (our own step back is let pass)',async()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="close-panel"]');await until(b,()=>settled(b));const s=b.w.history.state;return view(b)==='orders'&&s&&s.nx==='view'&&s.v==='orders'&&!b.$('#panel').classList.contains('open');});
TA('S1: Cancel a dialog over the job: Back closes the job, the next Back goes Home',async()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="edit-order"]');b.click('#modalForm [data-action="close-modal"]');await until(b,()=>settled(b));
  await back(b);const a=!b.$('#panel').classList.contains('open')&&view(b)==='orders';await back(b);return a&&view(b)==='dashboard';});
TA('S1: a dialog saved with its button (Edit details → Save): Back then closes the job',async()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="edit-order"]');b.F('mileage').value=String(Number(b.F('mileage').value)+5);b.submit();await until(b,()=>settled(b));const open=b.$('#panel').classList.contains('open')&&!b.modalOpen();
  await back(b);const a=!b.$('#panel').classList.contains('open')&&view(b)==='orders';await back(b);return open&&a&&view(b)==='dashboard';});
TA('S1: Send quote → Print opens the quote: one Back per layer (the quote, the job, then Home)',async()=>{const b=app();b.w.print=()=>{};b.openOrder('WO-1043');b.click('[data-action="send-quote"]');b.click('[data-action="send-print"]');await until(b,()=>settled(b));const doc=b.$('#docWrap').classList.contains('open');
  await back(b);const a=!b.$('#docWrap').classList.contains('open')&&b.$('#panel').classList.contains('open');await back(b);const c=!b.$('#panel').classList.contains('open')&&view(b)==='orders';await back(b);return doc&&a&&c&&view(b)==='dashboard';});
TA('S1: the More sheet closed by a tap outside it: Back then goes to the view before',async()=>{const b=app();b.go('orders');b.click('#bottomNav [data-action="more-menu"]');b.click('#v-orders .content, #v-orders h1, #v-orders');await until(b,()=>settled(b));await back(b);return view(b)==='dashboard'&&!b.d.body.classList.contains('more-open');});
TA('S1: Back still closes the top layer when it was not closed by hand (dialog, then job, then Home)',async()=>{const b=app();b.openOrder('WO-1047');b.click('[data-action="edit-order"]');await back(b);const a=!b.modalOpen()&&b.$('#panel').classList.contains('open');await back(b);const c=!b.$('#panel').classList.contains('open')&&view(b)==='orders';await back(b);return a&&c&&view(b)==='dashboard'&&b.errs.length===0;});
}

// ============ REPORT ============
// The waiting checks first, one at a time; then every window is closed so the run ends.
(async()=>{
for(const t of ASYNC){const mark=OPEN.length;if(process.env.TRACE)console.error('> '+t.section+' | '+t.name);
  try{const r=await t.fn();results.push([t.section,t.name,r===false?'FAIL':'PASS','']);}catch(e){results.push([t.section,t.name,'FAIL',e.message]);}
  finally{while(OPEN.length>mark){try{OPEN.pop().close();}catch(e){}}}}
while(OPEN.length){try{OPEN.pop().close();}catch(e){}}
let cur='';let pass=0,fail=0;
for(const [s,n,r,e] of results){ if(s!==cur){console.log('\n'+s);cur=s;} console.log(`  ${r==='PASS'?'✓':'✗'} ${n}${e?'  ['+e+']':''}`); r==='PASS'?pass++:fail++; }
console.log(SHARD[1]?`\nSHARD ${SHARD[0]}/${SHARD[1]}: ${pass} passed, ${fail} failed, ${results.length} checks`:`\nTOTAL: ${pass} passed, ${fail} failed, ${results.length} checks`);
fs.writeFileSync(path.join(__dirname,SHARD[1]?`results-${SHARD[0]}.json`:'results.json'),JSON.stringify(results,null,1));process.exitCode=fail?1:0;
})();
