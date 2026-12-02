/* Universal MiniMap controller */
(()=>{
'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const invoke=window.__TAURI__?.core?.invoke;
let publicData={categories:[],markers:[]}, layer=null, filter='', selected=new Set(), mapCalibrated=false;
const storage='universal.v3.waypoints';
const readWp=()=>{try{return JSON.parse(localStorage.getItem(storage))||[]}catch{return []}};
const saveWp=a=>localStorage.setItem(storage,JSON.stringify(a));
const panel={
home:`<div class="v3-hero"><h1>SCUM <em>UNIVERSAL</em></h1><p>MiniMap cục bộ · F11 · TAB ẩn/hiện</p><button data-v3-go="minimap">Mở MiniMap</button></div>`,
waypoint:`<article><h2>Waypoint của tôi</h2><p>Nhập tọa độ game X/Y (không phải tọa độ POI SCUM-MAP). Dữ liệu được lưu cục bộ.</p><form id="v3WpForm" class="v3-form"><input name="name" placeholder="Tên waypoint" required maxlength="80"><select name="type">${['Nhà','Loot','Bunker','Trader','Xe','Nguy hiểm'].map(v=>`<option>${v}</option>`).join('')}</select><input name="x" type="number" step="any" placeholder="Game X" required><input name="y" type="number" step="any" placeholder="Game Y" required><button type="submit">+ Lưu waypoint</button></form><div id="v3WpList"></div></article>`,
guide:`<article><h2>Hướng dẫn</h2><p>Vào game ở chế độ Borderless. F11 phải sao chép được tọa độ. TAB ẩn hoặc hiện MiniMap.</p></article>`,
settings:`<article><h2>Cài đặt Launcher</h2><label class="v3-setting"><input type="checkbox" id="v3Dense"> Giao diện gọn</label><label class="v3-setting"><input type="checkbox" id="v3Cluster" checked> Gom nhóm POI khi thu nhỏ bản đồ</label><p>Phím tắt, Overlay và điều khiển MiniMap nâng cao được giữ từ V2.</p><button id="v3SettingsOriginal">Mở cài đặt V2</button><button data-v3-go="minimap">Cấu hình MiniMap</button></article>`};
function renderWp(){const el=$('v3WpList');if(!el)return;el.innerHTML=readWp().map(w=>`<div class="v3-wp"><span>${esc(w.type)} · <b>${esc(w.name)}</b> (${w.x.toFixed(0)}, ${w.y.toFixed(0)})</span><span><button data-wp-go="${esc(w.id)}">Đến</button><button data-wp-delete="${esc(w.id)}">Xóa</button></span></div>`).join('')||'<p>Chưa có waypoint.</p>'}
function refreshMode(){}
function installPage(page){if(!panel[page])return;const box=$('tdAltPage');box.innerHTML=`<div class="v3-content">${panel[page]}</div>`;refreshMode();renderWp();if(page==='settings'){$('v3Dense').checked=localStorage.getItem('universal.v3.dense')==='true';$('v3Cluster').checked=localStorage.getItem('universal.v3.cluster')!=='false'}}
const originalButtons=Array.from(document.querySelectorAll('[data-td-page]'));originalButtons.forEach(b=>b.addEventListener('click',()=>{const page=b.dataset.tdPage;setTimeout(()=>installPage(page),0)}));
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.v3Go)document.querySelector(`[data-td-page="${t.dataset.v3Go}"]`)?.click();if(t.id==='v3SettingsOriginal'){$('settingsToggle')?.click();document.querySelector('[data-td-action="map"]')?.click()}if(t.id==='v3Dense'){localStorage.setItem('universal.v3.dense',String(t.checked))}if(t.dataset.wpDelete){saveWp(readWp().filter(w=>w.id!==t.dataset.wpDelete));renderWp()}if(t.dataset.wpGo){const w=readWp().find(x=>x.id===t.dataset.wpGo);if(w){document.querySelector('[data-td-action="map"]')?.click();map.flyTo(gameToLatLng(w.x,w.y),4)}}});
document.addEventListener('change',e=>{if(e.target.id==='v3Dense'){localStorage.setItem('universal.v3.dense',String(e.target.checked));document.body.classList.toggle('v3-dense',e.target.checked)}if(e.target.id==='v3Cluster'){localStorage.setItem('universal.v3.cluster',String(e.target.checked));drawPoi()}});
document.addEventListener('submit',e=>{if(e.target.id!=='v3WpForm')return;e.preventDefault();const f=new FormData(e.target),x=Number(f.get('x')),y=Number(f.get('y'));if(!Number.isFinite(x)||!Number.isFinite(y))return;const arr=readWp();arr.push({id:crypto.randomUUID(),name:String(f.get('name')),type:String(f.get('type')),x,y});saveWp(arr);e.target.reset();renderWp()});
// SCUM-MAP coordinates appear in a ~0..320 map-space; this provisional mapping MUST be calibrated against landmarks.
function poiToLatLng(m){return [256-m.y*256/320,m.x*256/320]}
function allCategories(){return [...publicData.categories,]}
function allMarkers(){return [...publicData.markers,]}
function renderPoiPanel(){const host=$('v3PoiPanel');if(!host)return;host.innerHTML=`<h3>SCUM POI <small>PUBLIC</small></h3><p class="v3-caution">POI Public hiển thị trong cửa sổ bản đồ lớn. Vị trí SCUM-MAP cần đối chiếu landmark trước khi xác nhận độ chính xác.</p><input id="v3PoiSearch" placeholder="Tìm category / POI..." value="${esc(filter)}"><div class="v3-category-list">${allCategories().map(c=>`<label><input type="checkbox" data-v3-cat="${c.id}" ${selected.has(c.id)?'checked':''}><span style="--poi-color:${esc(c.color||'#a33')}">${esc(c.name)}</span></label>`).join('')}</div><p id="v3PoiCount"></p>`;host.querySelectorAll('[data-v3-cat]').forEach(i=>i.addEventListener('change',()=>{if(i.checked)selected.add(Number(i.dataset.v3Cat));else selected.delete(Number(i.dataset.v3Cat));drawPoi()}));$('v3PoiSearch').addEventListener('input',e=>{filter=e.target.value.toLowerCase();drawPoi()});drawPoi()}

// V3.2.1: self-contained military SVG symbols; no external icon font/network.
const POI_SYMBOLS={
 bunker:'<path d="M3 20V10L12 4l9 6v10H3Z"/><path d="M8 20v-8h8v8M3 10h18"/>',
 abandoned:'<path d="M3 20V9l9-5 9 5v11H3Z"/><path d="m8 10 3 3-2 3 5 4m2-12-2 4 3 2M3 20h18"/>',
 secret:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1"/><path d="M12 16v2"/>',
 fuel:'<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M3 21h15M6 7h8v6H6z"/><path d="m16 9 3 3v6a2 2 0 0 0 4 0v-6l-3-3"/>',
 outpost:'<path d="M5 21V4m0 1 7-2 7 3-7 3-7-2M3 21h7"/><path d="M13 21v-7l4-3 4 3v7M12 21h11"/>',
 police:'<path d="m12 2 8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z"/><path d="m12 7 1.5 3.2 3.5.5-2.5 2.5.6 3.5-3.1-1.7-3.1 1.7.6-3.5L7 10.7l3.5-.5z"/>',
 poi:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 vehicle:'<path d="M5 16 7 9h10l2 7M4 16h16v4H4zM7 20v2m10-2v2M7 12h10"/>',
 boat:'<path d="m3 15 9 6 9-6-3-2H6zM12 13V3l7 8h-7M3 21c3-2 6-2 9 0 3-2 6-2 9 0"/>',
 aircraft:'<path d="m12 2 3 8 7 5v3l-10-4-10 4v-3l7-5zM9 20l3-2 3 2"/>',
 loot:'<path d="M4 7 12 3l8 4v10l-8 4-8-4zM4 7l8 5 8-5M12 12v9"/>',
 key:'<circle cx="8" cy="9" r="5"/><path d="m12 12 9 9m-4-4 2-2m-5-1 2-2"/>'
};
function poiKind(name){const n=String(name||'').toLowerCase();if(/secret|classified|hidden/.test(n)&&/bunker/.test(n))return 'secret';if(/abandoned/.test(n)&&/bunker/.test(n))return 'abandoned';if(/bunker/.test(n))return 'bunker';if(/gas|fuel|petrol/.test(n))return 'fuel';if(/police/.test(n))return 'police';if(/outpost|military base|camp/.test(n))return 'outpost';if(/vehicle|car|truck|motorcycle/.test(n))return 'vehicle';if(/boat|ship/.test(n))return 'boat';if(/aircraft|airfield|plane|helicopter/.test(n))return 'aircraft';if(/locker|lock|key/.test(n))return 'key';if(/loot|crate|supply/.test(n))return 'loot';return 'poi'}
const POI_COLORS={bunker:'#ef4444',abandoned:'#f59e0b',secret:'#a78bfa',fuel:'#34d399',outpost:'#fb923c',police:'#60a5fa',poi:'#cbd5e1',vehicle:'#22d3ee',boat:'#2dd4bf',aircraft:'#7dd3fc',loot:'#f9a8d4',key:'#facc15'};
function militaryPoiIcon(cat){const kind=poiKind(cat?.name);const color=POI_COLORS[kind];const svg=`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${POI_SYMBOLS[kind]}</svg>`;return L.divIcon({className:'v321-poi-wrap',html:`<span class="v321-poi v321-${kind}" style="--poi-accent:${color}">${svg}</span>`,iconSize:[32,36],iconAnchor:[16,33],popupAnchor:[0,-31],tooltipAnchor:[0,-25]})}
function militaryClusterIcon(cluster){const count=cluster.getChildCount();return L.divIcon({className:'v321-cluster-wrap',html:`<span class="v321-cluster"><span class="v321-cluster-cross">✚</span><strong>${count}</strong></span>`,iconSize:[42,42],iconAnchor:[21,21]})}
function drawPoi(){if(typeof map==='undefined'||typeof L==='undefined')return;if(layer)map.removeLayer(layer);layer=(L.markerClusterGroup&&localStorage.getItem('universal.v3.cluster')!=='false')?L.markerClusterGroup({chunkedLoading:true,maxClusterRadius:45,iconCreateFunction:militaryClusterIcon}):L.layerGroup();const cats=new Map(allCategories().map(c=>[c.id,c]));let count=0;for(const m of allMarkers()){if(!selected.has(m.categoryId))continue;const cat=cats.get(m.categoryId);if(filter&&!`${m.title} ${cat?.name||''}`.toLowerCase().includes(filter))continue;const marker=L.marker(poiToLatLng(m),{icon:militaryPoiIcon(cat),keyboard:true,title:String(m.title||cat?.name||'POI')});marker.bindTooltip(esc(m.title||cat?.name||'POI'));marker.bindPopup(`<b>${esc(m.title||cat?.name||'POI')}</b><p>${esc(cat?.name||'')}</p><small>SCUM-MAP: ${Number(m.x).toFixed(3)}, ${Number(m.y).toFixed(3)} · chưa hiệu chỉnh</small>`);layer.addLayer(marker);count++}layer.addTo(map);if($('v3PoiCount'))$('v3PoiCount').textContent=`${count} marker đang hiển thị`}

const mapPanel=document.createElement('section');mapPanel.id='v3PoiPanel';mapPanel.className='v3-poi-panel';$('mapShell')?.appendChild(mapPanel);
fetch('v3-poi-public.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{publicData=d;selected=new Set(d.categories.map(c=>c.id));renderPoiPanel()}).catch(()=>{mapPanel.textContent='Không tải được dữ liệu POI Public'});
installPage('home');document.querySelector('[data-td-page="home"]')?.click();document.body.classList.toggle('v3-dense',localStorage.getItem('universal.v3.dense')==='true');
})();
