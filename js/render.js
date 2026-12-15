// ============================================================
// ARCILLA HECHIZADA — catálogo universal + carrito
// ============================================================
let PRODUCTOS = [], PIEZAS_UNICAS = [], OPINIONES = [], FAQ = [], INICIO = {};
const WHATSAPP='34722379095', EMAIL='arcillahechizada@gmail.com', CART_KEY='arcillaHechizadaCarrito';
const BIZUM='722379095';
const FORMSPREE_ENDPOINT='https://formspree.io/f/xqpanapp';
const PAYPAL_BACKEND_BASE=window.ARCILLA_PAYPAL_BACKEND||'/api';

const GITHUB_REPO='arcillahechizada/arcilla-hechizada-web';
async function cargarCarpetaProductosGitHub(folder){
  const api=`https://api.github.com/repos/${GITHUB_REPO}/contents/${folder}?ref=main`;
  const r=await fetch(api,{cache:'no-store',headers:{'Accept':'application/vnd.github+json'}});
  if(!r.ok) throw new Error('No se pudo leer '+folder);
  const files=await r.json();
  const jsons=Array.isArray(files)?files.filter(f=>f.type==='file'&&/\.json$/i.test(f.name)):[];
  const datos=await Promise.all(jsons.map(async f=>{
    const rr=await fetch(f.download_url+`?t=${Date.now()}`,{cache:'no-store'});
    if(!rr.ok) return null;
    try{return await rr.json();}catch(e){return null;}
  }));
  return datos.filter(Boolean);
}
async function cargarDatos(){
  const [productosFallback,piezas,opiniones,faq,inicio]=await Promise.all([
    fetch('data/productos.json',{cache:'no-store'}).then(r=>r.ok?r.json():{productos:[]}).catch(()=>({productos:[]})),
    fetch('data/piezas-unicas.json',{cache:'no-store'}).then(r=>r.ok?r.json():{piezas:[]}).catch(()=>({piezas:[]})),
    fetch('data/opiniones.json',{cache:'no-store'}).then(r=>r.ok?r.json():{opiniones:[]}).catch(()=>({opiniones:[]})),
    fetch('data/faq.json',{cache:'no-store'}).then(r=>r.ok?r.json():{faq:[]}).catch(()=>({faq:[]})),
    fetch('data/inicio.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}))
  ]);

  // Cada carpeta se carga de forma independiente. Si una falla, las demás
  // siguen funcionando y nunca hacen desaparecer el catálogo general.
  // Camino rápido: el catálogo data/productos.json (lo regenera GitHub solo cada vez que cambias un producto)
  // ya trae TODO, así que no hace falta preguntar a GitHub en cada visita (eso tardaba ~12 s).
  // Solo si ese archivo no se puede leer, se usa el camino antiguo (leer carpeta por carpeta en GitHub).
  const catalogoRapido=Array.isArray(productosFallback.productos)?productosFallback.productos:[];
  const [generalesResult,infusionesResult,inciensosResult]=catalogoRapido.length
    ? [catalogoRapido.filter(p=>p.categoria!=='infusiones'&&p.categoria!=='inciensos'),catalogoRapido.filter(p=>p.categoria==='infusiones'),catalogoRapido.filter(p=>p.categoria==='inciensos')]
    : await Promise.all([
    cargarCarpetaProductosGitHub('data/productos').catch(()=>[]),
    cargarCarpetaProductosGitHub('data/infusiones').catch(()=>[]),
    cargarCarpetaProductosGitHub('data/inciensos').catch(()=>[])
  ]);

  const fallbackGenerales=Array.isArray(productosFallback.productos)
    ? productosFallback.productos.filter(p=>p.categoria!=='infusiones'&&p.categoria!=='inciensos')
    : [];

  const generales=generalesResult.length?generalesResult:fallbackGenerales;
  const infusiones=infusionesResult.map(p=>({...p,categoria:'infusiones'}));
  const inciensos=inciensosResult.map(p=>({...p,categoria:'inciensos'}));

  PRODUCTOS=[...generales,...infusiones,...inciensos];
  PRODUCTOS.sort(ordenProductos);

  PIEZAS_UNICAS=Array.isArray(piezas.piezas)?piezas.piezas:[];
  OPINIONES=Array.isArray(opiniones.opiniones)?opiniones.opiniones:[];
  FAQ=Array.isArray(faq.faq)?faq.faq:[];
  INICIO=inicio&&typeof inicio==='object'?inicio:{};
  actualizarContadorCarrito();
}
function ordenProductos(a,b){
  const oa=Number.isFinite(Number(a.orden))?Number(a.orden):999999;
  const ob=Number.isFinite(Number(b.orden))?Number(b.orden):999999;
  if(oa!==ob)return oa-ob;
  return String(a.nombre||'').localeCompare(String(b.nombre||''),'es',{sensitivity:'base'});
}
function escHTML(v=''){return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');}
function texto(v=''){return escHTML(v).replace(/\n/g,'<br>');}
function precioNumero(p){const n=Number(p?.precio);return Number.isFinite(n)?n:0;}
function precioTexto(p){return Number.isFinite(Number(p?.precio))?`${Number(p.precio).toFixed(2).replace('.',',')} €`:'Consultar';}
function bool(v){return v===true||v==='true';}
function etiquetaEstado(e){return ({disponible:'Disponible',bajo_pedido:'Bajo pedido',agotado:'Agotado',vendido:'Vendido',reservada:'Reservada',vendida:'Vendida',oculto:'No publicado'})[e]||e||'';}
function imagenProducto(p){return p.imagenPrincipal||(Array.isArray(p.galeria)&&p.galeria[0])||'';}
function bloqueSinFoto(){return '<div class="foto-pendiente">Fotografía pendiente</div>';}
function tarjetaProductoHTML(p){const est=etiquetaEstado(p.estado);return `<div class="producto-item"><a class="tarjeta-producto" href="ficha.html?id=${encodeURIComponent(p.id)}"><div class="foto imagen-tarjeta">${imagenProducto(p)?`<img src="${escHTML(imagenProducto(p))}" alt="${escHTML(altProducto(p))}" loading="lazy">`:bloqueSinFoto()}${est?`<span class="etiqueta ${['vendido','vendida'].includes(p.estado)?'etiqueta-vendida':'etiqueta-disponible'}">${escHTML(est)}</span>`:''}</div><div class="info info-tarjeta"><h3>${escHTML(p.nombre||'Producto')}</h3><p class="precio">${precioTexto(p)}</p>${p.descripcionCorta?`<p>${texto(p.descripcionCorta)}</p>`:''}</div></a>${accionTarjetaHTML(p)}</div>`;}
// Opciones compactas para comprar desde la tarjeta: mismos datos y mismas etiquetas que la ficha (así el carrito recibe lo mismo).
function opcionesTarjeta(p){const out=[];
if(bool(p.personalizable)&&bool(p.activarSelectorPersonalizacion)){(Array.isArray(p.opcionesPersonalizacionCliente)?p.opcionesPersonalizacionCliente:[]).forEach(s=>{const os=normalizarLista(s.opciones);if(os.length)out.push({tipo:'personalizacion',label:s.nombre||'Personalización',aria:s.nombre||'Elige una opción',ops:os});});}
if(bool(p.mostrarVariantes)){const vs=Array.isArray(p.variantes)?p.variantes.filter(v=>v&&v.disponible!==false&&v.disponible!=='false'):[];if(vs.length)out.push({tipo:'variante',label:'Color / variante',aria:'Elige tu opción',ops:vs.map(v=>{const n=String(v.color||v.nombre||'');return{nombre:n||'Variante',valor:n};})});}
if(bool(p.mostrarCollarLlavero)){let fs=normalizarLista(p.formatosDisponibles);if(!fs.length)fs=[{nombre:'Collar',valor:'Collar'},{nombre:'Llavero',valor:'Llavero'}];out.push({tipo:'formato',label:'Formato',aria:'¿Cómo lo quieres?',ops:fs});}
return out;}
// ---- Elección obligatoria: cada selector empieza en «Elige una opción» y hay que elegir antes de añadir al carrito ----
function opcionesSelectHTML(lista){const h=lista.map(x=>`<option value="${escHTML(x.valor)}">${escHTML(x.nombre)}</option>`).join('');return lista.length===1?h:`<option value="" selected disabled>Elige una opción</option>${h}`;}
function limpiarErrorEleccion(s){s.classList.remove('campo-error');s.removeAttribute('aria-invalid');const m=s.parentElement&&s.parentElement.querySelector('.mensaje-eleccion');if(m)m.remove();}
// Devuelve true si todo está elegido. Si falta alguno: lo marca en rojo, lo sacude y no deja continuar.
function comprobarEleccion(raiz){const vacios=[...raiz.querySelectorAll('select[data-tipo]')].filter(s=>!(s.value||'').trim());if(!vacios.length)return true;
vacios.forEach(s=>{s.classList.remove('campo-error');void s.offsetWidth;s.classList.add('campo-error');s.setAttribute('aria-invalid','true');const c=s.parentElement;if(c&&!c.querySelector('.mensaje-eleccion')){const m=document.createElement('p');m.className='mensaje-eleccion';m.setAttribute('role','alert');m.textContent='Elige una opción para poder añadirlo al carrito';c.appendChild(m);}});
try{vacios[0].scrollIntoView({block:'center',behavior:'smooth'});vacios[0].focus({preventScroll:true});}catch(e){}
return false;}
document.addEventListener('change',function(e){const s=e.target;if(s&&s.classList&&s.classList.contains('campo-error'))limpiarErrorEleccion(s);});
function accionTarjetaHTML(p){const href=`ficha.html?id=${encodeURIComponent(p.id)}`;
if(!sePuedeComprar(p))return `<div class="tarjeta-acciones"><a class="btn btn-secundario btn-tarjeta" href="${href}">Ver detalles</a></div>`;
const ops=opcionesTarjeta(p);
const sels=ops.map(o=>`<label class="tarjeta-campo"><span>${escHTML(o.label)}</span><select aria-label="${escHTML(o.aria)}" data-tipo="${o.tipo}" data-label="${escHTML(o.label)}">${opcionesSelectHTML(o.ops)}</select></label>`).join('');
return `<div class="tarjeta-acciones">${sels}<button type="button" class="btn btn-primario btn-tarjeta" data-add-carrito="${escHTML(p.id)}">Añadir al carrito</button></div>`;}
document.addEventListener('click',function(e){const b=e.target.closest&&e.target.closest('[data-add-carrito]');if(!b)return;e.preventDefault();const id=b.getAttribute('data-add-carrito'),p=PRODUCTOS.find(x=>x.id===id)||PIEZAS_UNICAS.find(x=>x.id===id);if(!p||!sePuedeComprar(p))return;const raiz=b.closest('.tarjeta-acciones');if(!comprobarEleccion(raiz))return;const o={};raiz.querySelectorAll('select[data-tipo]').forEach(s=>{const v=(s.value||'').trim();if(v)o[s.dataset.label||'Opción']=v;});añadirAlCarrito(p,o,1);});


function mediaInicioHTML(seccion, alt){
  const datos=INICIO&&INICIO[seccion] ? INICIO[seccion] : {};
  const media=Array.isArray(datos.media)?datos.media.filter(x=>x&&(x.src||x.video)):[];
  if(!media.length) return '';
  const id='inicio-media-'+seccion;
  return `<div class="inicio-media" id="${id}" data-count="${media.length}">
    <div class="inicio-media-viewport">
      ${media.map((m,i)=>{
        const tipo=String(m.tipo||'imagen').toLowerCase();
        const src=m.src||m.video||'';
        const activo=i===0?' activa':'';
        const caption=m.titulo?`<div class="inicio-media-caption">${escHTML(m.titulo)}</div>`:'';
        if(tipo==='video') return `<div class="inicio-media-slide${activo}" data-index="${i}"><video controls playsinline preload="metadata" src="${escHTML(src)}" aria-label="${escHTML(alt)}"></video>${caption}</div>`;
        return `<div class="inicio-media-slide${activo}" data-index="${i}"><img src="${escHTML(src)}" alt="${escHTML(m.alt||alt)}" loading="lazy">${caption}</div>`;
      }).join('')}
    </div>
    ${media.length>1?`<button class="inicio-media-prev" type="button" aria-label="Anterior">‹</button><button class="inicio-media-next" type="button" aria-label="Siguiente">›</button><div class="inicio-media-dots">${media.map((_,i)=>`<button type="button" class="inicio-media-dot${i===0?' activa':''}" data-index="${i}" aria-label="Ir a la imagen ${i+1}"></button>`).join('')}</div>`:''}
  </div>`;
}
// Imagen de cabecera de Infusiones / Inciensos: si hay una subida desde el panel (Inicio), sustituye a la de «próximamente».
function aplicarCabeceraCategoria(id,clave){const d=INICIO&&INICIO[clave];const img=document.getElementById(id);if(!img||!d||!d.imagen)return;img.src=d.imagen;if(d.alt)img.alt=d.alt;}
// Aviso del huerto (Infusiones / Inciensos / Plantas): enseña la primera FOTO de «Huerto» (panel > Inicio) si existe.
function aplicarAvisoHuerto(){const a=document.getElementById('aviso-huerto');if(!a)return;const img=a.querySelector('img');if(!img)return;const lista=(INICIO&&INICIO.huerto&&Array.isArray(INICIO.huerto.media))?INICIO.huerto.media:[];const m=lista.find(x=>x&&x.src&&String(x.tipo||'imagen').toLowerCase()==='imagen');if(m){img.src=m.src;img.alt=m.alt||'Mi huerto';img.hidden=false;}else{img.hidden=true;}}

// ---- Secciones opcionales (Packs, Velas): solo se listan si están activadas en el panel > Ajustes; si no, mensaje «muy pronto» y sin indexar ----
function aplicarSeccionOpcional(clave,idGrid,cat){(window.AJUSTES_P||Promise.resolve({})).then(a=>{const c=document.getElementById(idGrid);if(!c)return;if(a&&a[clave]){renderCategoria(idGrid,cat);}else{c.innerHTML='<p class="aviso-pendiente">Esta sección estará disponible muy pronto.</p>';const mt=document.createElement('meta');mt.name='robots';mt.content='noindex';document.head.appendChild(mt);}});}
// ---- Portada: bloque «Para empezar» con piezas destacadas (se eligen en el panel con «Destacar en la portada»; si hay menos de 4, se completa solo) ----
function tarjetaDestacadaHTML(p){const est=etiquetaEstado(p.estado);return `<a class="tarjeta-producto tarjeta-destacada" href="ficha.html?id=${encodeURIComponent(p.id)}"><div class="foto imagen-tarjeta"><img src="${escHTML(imagenProducto(p))}" alt="${escHTML(altProducto(p))}" loading="lazy">${est?`<span class="etiqueta etiqueta-disponible">${escHTML(est)}</span>`:''}</div><div class="info info-tarjeta"><h3>${escHTML(p.nombre||'Producto')}</h3><p class="precio">${precioTexto(p)}</p></div></a>`;}
function renderDestacados(){const c=document.getElementById('grid-destacados');if(!c)return;
const ok=p=>p&&p.estado!=='oculto'&&imagenProducto(p)&&!/collage/i.test(imagenProducto(p))&&!['agotado','vendido','vendida'].includes(p.estado)&&p.categoria!=='infusiones'&&p.categoria!=='inciensos';
const vis=PRODUCTOS.filter(ok);let sel=vis.filter(p=>bool(p.destacado));
if(sel.length<4){['amuletos','botellitas','pociones','grimorios','mandala'].forEach(cat=>{const x=vis.find(p=>p.categoria===cat&&!sel.includes(p));if(x&&sel.length<6)sel.push(x);});
for(const x of vis){if(sel.length>=6)break;if(!sel.includes(x))sel.push(x);}}
sel=sel.slice(0,6);const sec=c.closest('section');if(!sel.length){if(sec)sec.hidden=true;return;}
c.innerHTML=sel.map(tarjetaDestacadaHTML).join('');}
// ---- Foto en lugar del emoji en las tarjetas de categoría (usa la primera pieza publicada de cada una) ----
function fotosCategorias(){const m={'grimorios.html':'grimorios','amuletos.html':'amuletos','pociones.html':'pociones','mandalas.html':'mandala','botellitas.html':'botellitas','packs.html':'packs','velas.html':'velas'};
document.querySelectorAll('.categoria-card').forEach(a=>{const cat=m[a.getAttribute('href')];if(!cat)return;const lista=PRODUCTOS.filter(x=>(x.categoria===cat||x.categoria===cat+'s')&&x.estado!=='oculto'&&imagenProducto(x));const p=lista.find(x=>!/collage/i.test(imagenProducto(x)))||lista[0];const ic=a.querySelector('.icono');if(!p||!ic)return;const d=document.createElement('div');d.className='cat-foto';d.innerHTML=`<img src="${escHTML(imagenProducto(p))}" alt="" loading="lazy">`;ic.replaceWith(d);a.classList.add('con-foto');});}
function renderInicio(){
  const map=[['hero','hero-media','Imagen o vídeo del taller o pieza destacada'],['hecho_a_mano','manos-media','Manos trabajando la arcilla'],['personalizacion','personalizacion-media','Pieza personalizada'],['taller','taller-media','Taller o artesana'],['personalizados','personalizados-media','Pieza personalizada'],['huerto','huerto-media','El huerto de Arcilla Hechizada']];
  // Página Personalizados: si no tiene fotos propias, usa las de «Personalización» de la portada.
  if(!(INICIO.personalizados&&Array.isArray(INICIO.personalizados.media)&&INICIO.personalizados.media.some(x=>x&&(x.src||x.video)))&&INICIO.personalizacion)INICIO.personalizados=INICIO.personalizacion;
  map.forEach(([key,id,alt])=>{const c=document.getElementById(id);if(!c)return;const h=mediaInicioHTML(key,alt);c.innerHTML=h;if(!h){c.style.display='none';const g=c.closest('.bloque-2col, .hero-2col');if(g)g.classList.add('sin-media');}});
  document.querySelectorAll('.inicio-media').forEach(g=>{
    const slides=[...g.querySelectorAll('.inicio-media-slide')],dots=[...g.querySelectorAll('.inicio-media-dot')];
    if(slides.length<2)return;
    let n=0;
    const show=i=>{n=(i+slides.length)%slides.length;slides.forEach((x,j)=>x.classList.toggle('activa',j===n));dots.forEach((x,j)=>x.classList.toggle('activa',j===n));};
    g.querySelector('.inicio-media-prev')?.addEventListener('click',()=>show(n-1));
    g.querySelector('.inicio-media-next')?.addEventListener('click',()=>show(n+1));
    dots.forEach(d=>d.addEventListener('click',()=>show(Number(d.dataset.index)||0)));
  });
  renderDestacados();fotosCategorias();
  irAAncla();
}

// Si se llega con #ancla (p. ej. index.html#huerto), recoloca la vista cuando el contenido de la portada ya se ha cargado.
function irAAncla(){const h=location.hash;if(!h||h.length<2)return;const ir=()=>{const t=document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView({behavior:'auto',block:'start'});};ir();setTimeout(ir,400);setTimeout(ir,1200);window.addEventListener('load',()=>setTimeout(ir,300),{once:true});}
function renderCategoria(id,cat){const c=document.getElementById(id);if(!c)return;const ps=PRODUCTOS.filter(p=>p.categoria===cat&&p.estado!=='oculto'&&p.coleccion!=='linea_efecto_piedra').sort(ordenProductos);c.innerHTML=ps.length?ps.map(tarjetaProductoHTML).join(''):'<p class="aviso-pendiente">Todavía no hay productos publicados en esta categoría.</p>';}
function renderColeccion(id,coleccion){const c=document.getElementById(id);if(!c)return;const ps=PRODUCTOS.filter(p=>p.coleccion===coleccion&&p.estado!=='oculto').sort(ordenProductos);c.innerHTML=ps.length?ps.map(tarjetaProductoHTML).join(''):'<p class="aviso-pendiente">Todavía no hay productos publicados en esta colección.</p>';}
function renderPiezasUnicas(id){const c=document.getElementById(id);if(!c)return;c.innerHTML=PIEZAS_UNICAS.filter(p=>p.estado!=='oculto').map(tarjetaProductoHTML).join('');}
function youtubeEmbed(url){if(!url)return'';const m=String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);return m?`<div class="video-ficha"><iframe src="https://www.youtube.com/embed/${m[1]}" title="Vídeo del producto" loading="lazy" allowfullscreen></iframe></div>`:`<p><a class="btn btn-secundario" href="${escHTML(url)}" target="_blank" rel="noopener">Ver vídeo</a></p>`;}
function imagenes(p){const a=[];[imagenProducto(p)].concat(Array.isArray(p.galeria)?p.galeria:[]).forEach(x=>{if(x&&!a.includes(x))a.push(x);});return a;}
// Texto ALT automático de las fotos (lo usan Google y los lectores de pantalla): «Nombre — tipo de pieza». No hace falta rellenarlo a mano.
function altProducto(p,n){const T={amuletos:'amuleto de arcilla hecho a mano',pociones:'poción decorativa artesanal',botellitas:'botellita de protección artesanal',grimorios:'grimorio artesanal hecho a mano',mandala:'mandala de arcilla hecho a mano',infusiones:'infusión artesanal',inciensos:'incienso artesanal'};const base=`${p.nombre||'Producto'}${T[p.categoria]?' — '+T[p.categoria]:''}`;return n?`${base} (foto ${n})`:base;}
function galeriaHTML(p){const fs=imagenes(p);return `<div class="galeria-producto"><div class="foto-principal">${fs.length?`<img id="foto-principal-ficha" src="${escHTML(fs[0])}" alt="${escHTML(altProducto(p))}">`:bloqueSinFoto()}</div>${fs.length>1?`<div class="galeria-miniaturas">${fs.map((f,i)=>`<img class="miniatura ${i?'':'activa'}" src="${escHTML(f)}" alt="${escHTML(altProducto(p,i+1))}" data-foto="${escHTML(f)}" loading="lazy">`).join('')}</div>`:''}${p.video?youtubeEmbed(p.video):''}</div>`;}
function parrafos(v){return String(v||'').split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);}
function detalleDesplegable(titulo,contenido,clase=''){if(!contenido)return'';return `<details class="ficha-acordeon ${clase}"><summary>${escHTML(titulo)}</summary><div class="acordeon-contenido">${texto(contenido)}</div></details>`;}
function descripcionConLeerMas(v){const ps=parrafos(v);if(!ps.length)return'';if(ps.length===1)return `<section class="ficha-detalle"><h3>Descripción</h3><p>${texto(ps[0])}</p></section>`;return `<section class="ficha-detalle"><h3>Descripción</h3><p>${texto(ps[0])}</p><details class="leer-mas"><summary>Leer más</summary><div class="acordeon-contenido">${ps.slice(1).map(x=>`<p>${texto(x)}</p>`).join('')}</div></details></section>`;}
function normalizarLista(a){if(!Array.isArray(a))return[];return a.map(x=>typeof x==='string'?{nombre:x.trim(),valor:x.trim()}:{nombre:String(x.nombre||x.color||x.titulo||x.valor||'Opción').trim(),valor:String(x.valor||x.nombre||x.color||x.titulo||'Opción').trim()});}
function opcionesProducto(p){const out=[];if(bool(p.personalizable)){let h='<section class="opciones-ficha"><h3>Personalización</h3>';if(p.opcionesPersonalizacion)h+=`<p>${texto(p.opcionesPersonalizacion)}</p>`;const sels=Array.isArray(p.opcionesPersonalizacionCliente)?p.opcionesPersonalizacionCliente:[];if(bool(p.activarSelectorPersonalizacion)&&sels.length)sels.forEach((s,i)=>{const os=normalizarLista(s.opciones);if(!os.length)return;h+=`<div class="campo-opcion"><label for="personalizacion-${i}">${escHTML(s.nombre||'Elige una opción')}</label><select id="personalizacion-${i}" data-tipo="personalizacion" data-label="${escHTML(s.nombre||'Personalización')}">${opcionesSelectHTML(os)}</select></div>`;});h+='</section>';out.push(h);}
if(bool(p.mostrarVariantes)){const vs=Array.isArray(p.variantes)?p.variantes.filter(v=>v&&v.disponible!==false&&v.disponible!=='false'):[];if(vs.length)out.push(`<section class="opciones-ficha"><h3>Variantes / colores</h3><div class="campo-opcion"><label for="select-variante">Elige tu opción</label><select id="select-variante" data-tipo="variante" data-label="Color / variante">${opcionesSelectHTML(vs.map(v=>{const n=String(v.color||v.nombre||'');return{nombre:n||'Variante',valor:n};}))}</select></div></section>`);}
if(bool(p.mostrarCollarLlavero)){let fs=normalizarLista(p.formatosDisponibles);if(!fs.length)fs=[{nombre:'Collar',valor:'Collar'},{nombre:'Llavero',valor:'Llavero'}];out.push(`<section class="opciones-ficha"><h3>Formato</h3><div class="campo-opcion"><label for="select-formato">¿Cómo lo quieres?</label><select id="select-formato" data-tipo="formato" data-label="Formato">${opcionesSelectHTML(fs)}</select></div></section>`);}
if(bool(p.permiteOtroColor))out.push(`<section class="opciones-ficha"><h3>Otro color</h3><p>Puedes solicitar otro color aunque no aparezca entre las fotografías.</p><div class="campo-opcion"><label for="input-otro-color">Color que te gustaría</label><input id="input-otro-color" data-tipo="otro-color" data-label="Otro color" type="text" placeholder="Escribe aquí el color"></div></section>`);return out.join('');}
function opcionesSeleccionadas(){const d={};document.querySelectorAll('#ficha-contenido select[data-tipo],#ficha-contenido input[data-tipo]').forEach(e=>{const v=(e.value||'').trim();if(v)d[e.dataset.label||'Opción']=v;});return d;}
function mensajeConsulta(p){const o=opcionesSeleccionadas();let m=`Hola, me gustaría consultar/pedir este producto de Arcilla Hechizada:\n\n${p.nombre} — ${precioTexto(p)}`;Object.entries(o).forEach(([k,v])=>m+=`\n${k}: ${v}`);if(p.estado==='bajo_pedido')m+='\n\nSé que este producto es bajo pedido.';return m;}
function actualizarPedido(){const p=window.PRODUCTO_ACTUAL;if(!p)return;const m=mensajeConsulta(p),wa=document.getElementById('btn-wa'),em=document.getElementById('btn-email');if(wa)wa.href=`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(m)}`;if(em)em.href=`mailto:${EMAIL}?subject=${encodeURIComponent('Consulta sobre '+p.nombre)}&body=${encodeURIComponent(m)}`;}
function normalizarMetodosPago(v){if(!Array.isArray(v))return[];return v.map(x=>{if(typeof x==='string')return x.trim();if(x&&typeof x==='object')return String(x.forma||x.nombre||x.value||'').trim();return '';}).filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i);}
function itemCarrito(p,o){return{key:p.id+'::'+JSON.stringify(o||{}),id:p.id,nombre:p.nombre,precio:precioNumero(p),imagen:imagenProducto(p),opciones:o||{},cantidad:1,pagos:normalizarMetodosPago(p.formasPagoDisponibles)};}
function leerCarrito(){try{const c=JSON.parse(localStorage.getItem(CART_KEY)||'[]');return Array.isArray(c)?c:[];}catch(e){return[];}}
function guardarCarrito(c){localStorage.setItem(CART_KEY,JSON.stringify(c));actualizarContadorCarrito();}
function actualizarContadorCarrito(){const n=leerCarrito().reduce((s,i)=>s+(Number(i.cantidad)||0),0);document.querySelectorAll('#contador-carrito').forEach(e=>e.textContent=n);}
function añadirAlCarrito(p,o,cantidad=1){const c=leerCarrito(),it=itemCarrito(p,o),old=c.find(x=>x.key===it.key);if(old)old.cantidad+=cantidad;else{it.cantidad=cantidad;c.push(it);}guardarCarrito(c);mostrarAvisoCarrito('Producto añadido al carrito',{nombre:p.nombre,enlace:true});}
function mostrarAvisoCarrito(t,op){op=op||{};let a=document.getElementById('aviso-carrito');if(!a){a=document.createElement('div');a.id='aviso-carrito';a.className='aviso-carrito';a.setAttribute('role','status');a.setAttribute('aria-live','polite');document.body.appendChild(a);}
a.innerHTML=`<div class="aviso-carrito-texto"><strong>${op.enlace?'✓ ':''}${escHTML(t)}</strong>${op.nombre?`<span>${escHTML(op.nombre)}</span>`:''}</div>${op.enlace?'<a class="aviso-carrito-enlace" href="carrito.html">Ver carrito</a>':''}`;
a.classList.add('visible');clearTimeout(window._aviso);window._aviso=setTimeout(()=>a.classList.remove('visible'),op.enlace?5000:2400);}
function sePuedeComprar(p){return bool(p.activarCompra)&&!['agotado','vendido','vendida','reservada','oculto'].includes(p.estado)&&Number.isFinite(Number(p.precio));}
function accionesCompra(p){if(!sePuedeComprar(p))return '';const cantidad=(p.categoria==='infusiones'||p.categoria==='inciensos')?`<div class="cantidad-ficha"><span>Cantidad</span><button type="button" id="cantidad-menos">−</button><strong id="cantidad-valor">1</strong><button type="button" id="cantidad-mas">+</button></div>`:'';return `${cantidad}<div class="ficha-botones ficha-botones-tienda"><button id="btn-carrito" class="btn btn-carrito" type="button">Añadir al carrito</button><a id="btn-wa" href="#" class="btn btn-whatsapp-producto" target="_blank" rel="noopener">WhatsApp · dudas / personalizar</a><a id="btn-email" href="#" class="btn btn-secundario">Enviar correo</a></div>`;}
function fichaEspecial(p){if(p.categoria==='infusiones'){return `${descripcionConLeerMas(p.descripcionCompleta||p.descripcion)}${detalleDesplegable('Modo de empleo',p.modoEmpleo)}${detalleDesplegable('Ingredientes',p.ingredientes)}${p.medidas?`<section class="ficha-detalle"><h3>Cantidad / formato</h3><p>${texto(p.medidas)}</p></section>`:''}`;}
if(p.categoria==='inciensos'){return `${descripcionConLeerMas(p.descripcionCompleta||p.descripcion)}${detalleDesplegable('Notas olfativas',p.notasOlfativas)}${detalleDesplegable('Modo de uso',p.modoUso)}${detalleDesplegable('Características',p.caracteristicas)}${detalleDesplegable('Ingredientes',p.ingredientes)}${p.medidas?`<section class="ficha-detalle"><h3>Cantidad / formato</h3><p>${texto(p.medidas)}</p></section>`:''}`;}
const inc=(Array.isArray(p.contenidoPack)?p.contenidoPack:[]).map(x=>typeof x==='string'?x:(x&&x.item)||'').filter(Boolean);const bloquePack=(inc.length?`<section class="ficha-detalle"><h3>Qué incluye</h3><ul class="lista-pack">${inc.map(x=>`<li>${escHTML(x)}</li>`).join('')}</ul></section>`:'')+(p.pasoAPaso?`<section class="ficha-detalle"><h3>Paso a paso del ritual</h3><p>${texto(p.pasoAPaso)}</p></section>`:'');
return `${descripcionConLeerMas(p.descripcionCompleta||p.descripcion)}${bloquePack}${detalleDesplegable('Simbolismo y uso',p.simbolismo||p.simbolismoUso)}${detalleDesplegable('Materiales',p.materiales)}${p.medidas?`<section class="ficha-detalle"><h3>Medidas</h3><p>${texto(p.medidas)}</p></section>`:''}${detalleDesplegable('Cuidados',p.cuidados)}${p.elaboracion?`<section class="ficha-detalle"><h3>Elaboración</h3><p>${texto(p.elaboracion)}</p></section>`:''}`;}
// Formas de pago que se muestran en TODAS las fichas (solo informativo: no afecta al carrito ni al cobro).
const PAGOS_FICHA=[['💳','Tarjeta bancaria',''],['📲','Bizum',''],['🅿️','PayPal',''],['💶','Efectivo','Solo en recogida en el taller, con cita previa']];
function pagosFichaHTML(){return `<section class="pagos-ficha" aria-label="Formas de pago"><h3>Formas de pago</h3><ul>${PAGOS_FICHA.map(([i,n,nota])=>`<li><span class="pago-ico" aria-hidden="true">${i}</span><span><strong>${n}</strong>${nota?`<small>${nota}</small>`:''}</span></li>`).join('')}</ul></section>`;}
// «Volver atrás» de la ficha: si se entra directo (enlace, WhatsApp…) lleva a la categoría del producto, no a la tienda general.
function destinoVolverFicha(p){const pag={amuletos:'amuletos.html',botellitas:'botellitas.html',pociones:'pociones.html',grimorios:'grimorios.html',mandala:'mandalas.html',mandalas:'mandalas.html',infusiones:'infusiones.html',inciensos:'inciensos.html',plantas_semillas:'plantas-semillas.html',difusores:'difusores-y-plantas.html',packs:'packs.html',velas:'velas.html'};const d=p.coleccion==='linea_efecto_piedra'?'linea-efecto-piedra.html':(pag[p.categoria]||'');const b=document.querySelector('main .btn-volver-atras');if(b&&d)b.setAttribute('href',d);}
function seoFicha(p){try{const base='https://www.arcillahechizada.com',url=base+'/ficha?id='+encodeURIComponent(p.id),titulo=`${p.nombre||'Pieza artesanal'} — Arcilla Hechizada`;const desc=String(p.descripcionCorta||p.descripcion||'').replace(/\s+/g,' ').trim().slice(0,300);let img=imagenProducto(p)||'';if(img&&!/^https?:/i.test(img))img=base+'/'+encodeURI(String(img).replace(/^\/+/,''));
const meta=(attr,key,val)=>{if(!val)return;let m=document.head.querySelector(`meta[${attr}="${key}"]`);if(!m){m=document.createElement('meta');m.setAttribute(attr,key);document.head.appendChild(m);}m.setAttribute('content',val);};
meta('name','description',desc);meta('property','og:type','product');meta('property','og:title',titulo);meta('property','og:description',desc);meta('property','og:url',url);meta('property','og:image',img);meta('name','twitter:card','summary_large_image');
let can=document.head.querySelector('link[rel="canonical"]');if(!can){can=document.createElement('link');can.rel='canonical';document.head.appendChild(can);}can.href=url;
const ld={'@context':'https://schema.org','@type':'Product',name:p.nombre,description:desc,url};if(img)ld.image=[img];ld.brand={'@type':'Brand',name:'Arcilla Hechizada'};const pr=precioNumero(p);const vendida=['vendido','vendida'].includes(p.estado);if(pr>0){ld.offers={'@type':'Offer',price:pr.toFixed(2),priceCurrency:'EUR',url};if(vendida)ld.offers.availability='https://schema.org/SoldOut';else if(p.estado==='agotado')ld.offers.availability='https://schema.org/OutOfStock';else if(sePuedeComprar(p))ld.offers.availability='https://schema.org/InStock';}
let sc=document.getElementById('ld-producto');if(!sc){sc=document.createElement('script');sc.type='application/ld+json';sc.id='ld-producto';document.head.appendChild(sc);}sc.textContent=JSON.stringify(ld);
const cats={amuletos:['Amuletos','amuletos'],botellitas:['Botellitas','botellitas'],pociones:['Pociones','pociones'],grimorios:['Grimorios','grimorios'],mandala:['Mandalas','mandalas'],mandalas:['Mandalas','mandalas'],infusiones:['Infusiones','infusiones'],inciensos:['Inciensos','inciensos'],packs:['Packs para rituales','packs'],velas:['Velas','velas']},cat=cats[p.categoria];const mig=[['Inicio',base+'/'],['Tienda',base+'/tienda']];if(cat)mig.push([cat[0],base+'/'+cat[1]]);mig.push([p.nombre||'Pieza artesanal',url]);
let sb=document.getElementById('ld-migas');if(!sb){sb=document.createElement('script');sb.type='application/ld+json';sb.id='ld-migas';document.head.appendChild(sb);}sb.textContent=JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:mig.map((m,i)=>({'@type':'ListItem',position:i+1,name:m[0],item:m[1]}))});}catch(e){}}
// Líneas de confianza de la ficha: envío y plazo, visibles junto al precio (2026-12).
// El plazo se lee de los datos del producto («Tiempo de creación/preparación: …») y, si no está, se deduce de la categoría.
function plazoPreparacion(p){
  const m=String(p.notaInterna||'').match(/Tiempo de (?:creaci[oó]n|preparaci[oó]n)\s*:\s*([^.\n]+)/i);
  if(m&&m[1].trim())return m[1].trim();
  const c=p.categoria;
  if(c==='amuletos'||c==='pociones'||c==='mandala'||c==='mandalas')return 'de 3 a 4 días';
  if(c==='botellitas')return 'unos 2 días';
  if(c==='grimorios')return /caja/i.test(String(p.id||'')+' '+String(p.nombre||''))?'de 8 a 10 días':'de 4 a 5 días';
  return '';
}
function promesasFichaHTML(p,comprable){
  if(!comprable)return '';
  const yaHecha=!PRODUCTOS.some(x=>x.id===p.id)&&PIEZAS_UNICAS.some(x=>x.id===p.id);
  const plazo=yaHecha?'':plazoPreparacion(p);
  let h=`<li><span aria-hidden="true">📦</span> Envío con seguimiento desde ${formatoEuros(ENVIO_TARIFAS.peninsula)}</li>`;
  if(yaHecha)h+='<li><span aria-hidden="true">⏳</span> Pieza ya elaborada: sale el siguiente día laborable, más el envío</li>';
  else if(plazo)h+=`<li><span aria-hidden="true">⏳</span> Preparación: ${escHTML(plazo)}, más el envío</li>`;
  return `<ul class="ficha-promesas">${h}</ul>`;
}
// Cajas con imagen personalizada: explica cómo se entrega la imagen (es en la ficha donde se paga).
function notaImagenCajaHTML(p,comprable){
  if(!comprable||!bool(p.personalizable))return '';
  const sels=Array.isArray(p.opcionesPersonalizacionCliente)?p.opcionesPersonalizacionCliente:[];
  if(!sels.some(x=>/imagen/i.test(String(x&&x.nombre||''))))return '';
  const wa=`https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hola, quiero encargar '+(p.nombre||'una caja grimorio personalizada')+' y te envío mi imagen o mi idea.')}`;
  return `<section class="nota-imagen-caja"><h3>¿Cómo me envías tu imagen?</h3><p>Al hacer el pedido, envíame tu imagen o tu idea por WhatsApp y la repasamos antes de empezar. Te confirmo precio y plazo antes de modelarla.</p><a class="btn btn-whatsapp-producto" href="${wa}" target="_blank" rel="noopener">Enviar mi imagen por WhatsApp</a></section>`;
}
function renderFicha(){const id=new URLSearchParams(location.search).get('id')||new URLSearchParams(location.search).get('producto'),c=document.getElementById('ficha-contenido');if(!c)return;if(!id){c.innerHTML='<p class="aviso-pendiente">No se ha indicado ningún producto.</p>';return;}const p=PRODUCTOS.find(x=>x.id===id)||PIEZAS_UNICAS.find(x=>x.id===id);if(!p||p.estado==='oculto'){c.innerHTML='<p class="aviso-pendiente">Este producto todavía no está publicado.</p>';return;}window.PRODUCTO_ACTUAL=p;document.body.classList.add('pagina-ficha');destinoVolverFicha(p);document.title=`${p.nombre||'Producto'} — Arcilla Hechizada`;seoFicha(p);const est=etiquetaEstado(p.estado),comprable=sePuedeComprar(p);c.innerHTML=`<article class="ficha-producto ficha-universal">${galeriaHTML(p)}<div class="detalles-ficha"><span class="eyebrow">${escHTML(p.categoria||'Pieza artesanal')}</span><h1>${escHTML(p.nombre||'Producto')}</h1><div class="ficha-precio-fila"><p class="ficha-precio">${precioTexto(p)}</p>${est?`<span class="etiqueta etiqueta-ficha ${['vendido','vendida'].includes(p.estado)?'etiqueta-vendida':'etiqueta-disponible'}">${escHTML(est)}</span>`:''}</div>${promesasFichaHTML(p,comprable)}${opcionesProducto(p)}${notaImagenCajaHTML(p,comprable)}${accionesCompra(p)}${!comprable?'<p class="aviso-pendiente aviso-no-compra">Este producto no está disponible para compra online en este momento.</p>':''}${fichaEspecial(p)}${comprable?pagosFichaHTML():''}</div></article>`;
 c.querySelectorAll('.miniatura').forEach(m=>m.addEventListener('click',()=>{const im=c.querySelector('#foto-principal-ficha');if(im)im.src=m.dataset.foto;c.querySelectorAll('.miniatura').forEach(x=>x.classList.remove('activa'));m.classList.add('activa');}));
 if(comprable){let cantidad=1;const cv=c.querySelector('#cantidad-valor');const menos=c.querySelector('#cantidad-menos');const mas=c.querySelector('#cantidad-mas');if(cv&&menos&&mas){menos.addEventListener('click',()=>{cantidad=Math.max(1,cantidad-1);cv.textContent=cantidad;});mas.addEventListener('click',()=>{cantidad++;cv.textContent=cantidad;});}document.getElementById('btn-carrito').addEventListener('click',()=>{if(!comprobarEleccion(document.getElementById('ficha-contenido')))return;añadirAlCarrito(p,opcionesSeleccionadas(),cantidad);});document.querySelectorAll('#ficha-contenido select[data-tipo],#ficha-contenido input[data-tipo]').forEach(e=>{e.addEventListener('change',actualizarPedido);e.addEventListener('input',actualizarPedido);});actualizarPedido();}
}
// TABLA ÚNICA DE ENVÍO (el backend /api/paypal-create-order es la autoridad final)
const ENVIO_TARIFAS={peninsula:5.95,baleares:7.55,canarias:10.90,ceuta:7.55,melilla:7.55};
const ENVIO_ZONAS_ES=[
  {zona:'baleares',prefijos:[7]},
  {zona:'canarias',prefijos:[35,38]},
  {zona:'ceuta',prefijos:[51]},
  {zona:'melilla',prefijos:[52]},
  {zona:'peninsula',prefijos:[1,2,3,4,5,6,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,36,37,39,40,41,42,43,44,45,46,47,48,49,50]}
];
const PAISES_CHECKOUT=[['ES','España'],['PT','Portugal'],['FR','Francia'],['IT','Italia'],['DE','Alemania'],['GB','Reino Unido'],['US','Estados Unidos'],['XX','Otro país']];
function esPaisEspana(pais){return String(pais||'ES').toUpperCase()==='ES';}
// Devuelve {tipo:'es',zona,precio} | {tipo:'internacional'} | {tipo:'pendiente'} (sin CP) | {tipo:'invalido'}
function resolverEnvio(pais,cp){
  if(!esPaisEspana(pais))return {tipo:'internacional'};
  const raw=String(cp||'').trim();
  if(!raw)return {tipo:'pendiente'};
  if(!/^\d{5}$/.test(raw))return {tipo:'invalido'};
  const pref=Number(raw.slice(0,2));
  const z=ENVIO_ZONAS_ES.find(x=>x.prefijos.includes(pref));
  if(!z)return {tipo:'invalido'};
  return {tipo:'es',zona:z.zona,precio:ENVIO_TARIFAS[z.zona]};
}
function calcularEnvio(cp,pais){const r=resolverEnvio(pais,cp);return r.tipo==='es'?r.precio:null;}
function paisCheckout(){return document.getElementById('cliente-pais')?.value||'ES';}
function whatsappInternacionalURL(){return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hola, quiero hacer un pedido de Arcilla Hechizada desde fuera de España y quisiera consultar la opción de envío más económica.')}`;}
function metodosPagoCarrito(c){const listas=c.map(i=>{const actual=PRODUCTOS.find(p=>p.id===i.id)||PIEZAS_UNICAS.find(p=>p.id===i.id);const metodosActuales=actual?normalizarMetodosPago(actual.formasPagoDisponibles):[];return metodosActuales.length?metodosActuales:(normalizarMetodosPago(i.pagos).length?normalizarMetodosPago(i.pagos):['Bizum','PayPal','Efectivo']);});if(!listas.length)return['Bizum','PayPal','Efectivo'];const union=[...new Set(listas.flat())];const orden=['Bizum','PayPal','Efectivo'];return [...orden.filter(x=>union.includes(x)),...union.filter(x=>!orden.includes(x))];}

function generarNumeroPedido(){
  const d=new Date();
  const dd=String(d.getDate()).padStart(2,'0');
  const mm=String(d.getMonth()+1).padStart(2,'0');
  const hh=String(d.getHours()).padStart(2,'0');
  const min=String(d.getMinutes()).padStart(2,'0');
  return `#AH-${dd}${mm}${hh}:${min}`;
}
function formatoEuros(n){return Number(n||0).toFixed(2).replace('.',',')+' €';}

// ------------------------------------------------------------
// CHECKOUT — estado compartido
// ------------------------------------------------------------
const BIZUM_VISIBLE='722 37 90 95';
const CHK={sdk:{},seq:0,ocupado:false,terminado:false,numero:null,numeroTs:0,ctx:null};
function esEfectivo(m){return m==='Efectivo';}
function numeroPedidoActual(){
  if(!CHK.numero||Date.now()-CHK.numeroTs>20*60*1000){CHK.numero=generarNumeroPedido();CHK.numeroTs=Date.now();}
  return CHK.numero;
}
function mostrarError(msg){
  const e=document.getElementById('pago-error');
  if(!e)return;
  e.textContent=msg||'';
  e.hidden=!msg;
}
function verError(){const e=document.getElementById('pago-error');if(e&&!e.hidden){try{e.scrollIntoView({behavior:'smooth',block:'center'});}catch(_){}}}
function datosClienteCrudo(){
  const get=id=>(document.getElementById(id)?.value||'').trim();
  return {nombre:get('cliente-nombre'),email:get('cliente-email'),telefono:get('cliente-telefono'),direccion:get('cliente-direccion'),cp:get('cp-envio'),pais:(document.getElementById('cliente-pais')?.value||'ES')};
}
// En Efectivo (recogida en taller) no se usa ni se envía dirección ni código postal.
function datosCliente(metodo){
  const c=datosClienteCrudo();
  const m=metodo||document.getElementById('metodo-pago')?.value||'';
  if(esEfectivo(m)){c.direccion='';c.cp='';c.pais='ES';}
  return c;
}
function validarDatosCheckout(cliente,metodo){
  if(!cliente.nombre||!cliente.email||!cliente.telefono) return 'Completa nombre y apellidos, correo electrónico y teléfono antes de continuar.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliente.email)) return 'El correo electrónico no parece válido. Revísalo para poder enviarte la confirmación.';
  if(!esEfectivo(metodo)){
    if(!esPaisEspana(cliente.pais)) return 'Envío internacional — consulta el envío por WhatsApp antes de pagar.';
    if(!cliente.direccion) return 'Completa la dirección de entrega.';
    if(resolverEnvio('ES',cliente.cp).tipo!=='es') return 'Introduce un código postal español válido de 5 cifras.';
  }
  return '';
}
// Carrito antiguo: contrasta cada línea con el catálogo actual. Si el precio cambió, lo actualiza y avisa.
function sincronizarPreciosCarrito(c){
  const cambios=[];
  c.forEach(i=>{
    const act=PRODUCTOS.find(p=>p.id===i.id)||PIEZAS_UNICAS.find(p=>p.id===i.id);
    if(!act||!sePuedeComprar(act))return;
    const nuevo=precioNumero(act);
    if(Math.abs(nuevo-(Number(i.precio)||0))>0.005){
      cambios.push(`El precio de «${i.nombre}» ha cambiado de ${formatoEuros(i.precio)} a ${formatoEuros(nuevo)}.`);
      i.precio=nuevo;
    }
  });
  if(cambios.length)guardarCarrito(c);
  return {cambios};
}
function subtotalCarrito(c){return c.reduce((s,i)=>s+(Number(i.precio)||0)*(Number(i.cantidad)||1),0);}
function actualizarResumenCheckout(c,metodo){
  const subtotal=subtotalCarrito(c);
  const cp=document.getElementById('cp-envio')?.value||'';
  const efectivo=esEfectivo(metodo);
  const r=efectivo?{tipo:'es',precio:0}:resolverEnvio(paisCheckout(),cp);
  const env=r.tipo==='es'?r.precio:null;
  const envioEl=document.querySelector('.envio-linea strong'),totalEl=document.querySelector('.ticket-total strong');
  if(envioEl) envioEl.textContent=efectivo?'No aplica (recogida en taller)':(r.tipo==='internacional'?'A consultar por WhatsApp':(env===null?(r.tipo==='invalido'?'Código postal no válido':`Desde ${formatoEuros(ENVIO_TARIFAS.peninsula)}, se calcula con tu código postal`):formatoEuros(env)));
  if(totalEl) totalEl.textContent=r.tipo==='internacional'?'A consultar':formatoEuros(subtotal+(env||0));
  const totalTxt=document.querySelector('.ticket-total > span');
  if(totalTxt) totalTxt.textContent=(efectivo||env!==null||r.tipo==='internacional')?'TOTAL':'Total sin envío';
  const aviso=document.getElementById('aviso-internacional');
  if(aviso) aviso.hidden=!(r.tipo==='internacional'&&!efectivo);
  return {subtotal,env,tipo:r.tipo,zona:r.zona||null};
}
function lineasProductos(c){
  return c.map(i=>{
    const precio=Number(i.precio)||0,cantidad=Number(i.cantidad)||1;
    let t=`- ${i.nombre} × ${cantidad} — ${formatoEuros(precio*cantidad)}`;
    Object.entries(i.opciones||{}).forEach(([k,v])=>t+=`\n  ${k}: ${v}`);
    return t;
  }).join('\n');
}
function construirDetallePedido(c,subtotal,envio,cliente,metodo,numero,estado){
  const total=subtotal+(envio||0);
  let t=`Pedido ${numero}\n\n`;
  t+=`Cliente: ${cliente.nombre}\nTeléfono: ${cliente.telefono}\nEmail: ${cliente.email}\n`;
  if(cliente.direccion) t+=`Dirección: ${cliente.direccion}\n`;
  if(cliente.cp) t+=`Código postal: ${cliente.cp}\n`;
  t+=`\nPRODUCTOS:\n${lineasProductos(c)}\n`;
  t+=`\nSubtotal: ${formatoEuros(subtotal)}\n`;
  if(esEfectivo(metodo)) t+='Envío: No aplica — recogida en taller\n';
  else t+=`Envío: ${formatoEuros(envio||0)}\n`;
  t+=`TOTAL: ${formatoEuros(total)}\nForma de pago: ${metodo}\n`;
  if(estado) t+=`Estado del pago: ${estado}\n`;
  return t;
}
const esperar=ms=>new Promise(r=>setTimeout(r,ms));
async function enviarPedidoFormspree(c,subtotal,envio,cliente,metodo,numero,extra={}){
  const total=subtotal+(envio||0);
  const fd=new FormData();
  fd.append('_subject',`Nuevo pedido ${numero} — ${cliente.nombre}`);
  fd.append('email',cliente.email);            // Formspree usa exactamente este campo
  fd.append('name',cliente.nombre);
  fd.append('phone',cliente.telefono);
  fd.append('numero_pedido',numero);
  fd.append('forma_pago',metodo);
  fd.append('estado_pago',extra.estado||'');
  if(extra.paypalOrderId) fd.append('paypal_order_id',extra.paypalOrderId);
  fd.append('productos',lineasProductos(c));
  fd.append('subtotal',formatoEuros(subtotal));
  fd.append('gastos_envio',esEfectivo(metodo)?'No aplica — recogida en taller':formatoEuros(envio||0));
  fd.append('total',formatoEuros(total));
  fd.append('address',cliente.direccion||'Recogida en taller');
  fd.append('codigo_postal',cliente.cp||'No aplica');
  fd.append('message',construirDetallePedido(c,subtotal,envio,cliente,metodo,numero,extra.estado));
  let ultimo;
  for(let intento=1;intento<=2;intento++){
    try{
      const r=await fetch(FORMSPREE_ENDPOINT,{method:'POST',body:fd,headers:{Accept:'application/json'}});
      if(r.ok) return r;
      ultimo=new Error('Formspree respondió '+r.status);
      if(r.status<500) break;            // error de datos: reintentar no ayuda
    }catch(e){ultimo=e;}
    await esperar(900);
  }
  throw ultimo||new Error('Formspree no ha aceptado el pedido');
}

// ------------------------------------------------------------
// BACKEND DE PAGOS (Cloudflare Pages Functions, rutas /api/...) / PAYPAL
// ------------------------------------------------------------
async function paypalBackend(path,options={}){
  const base=PAYPAL_BACKEND_BASE.replace(/\/$/,'');
  const ctl=typeof AbortController!=='undefined'?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),30000):null;
  let r;
  try{ r=await fetch(base+path,Object.assign({},options,ctl?{signal:ctl.signal}:{})); }
  finally{ if(timer)clearTimeout(timer); }
  let data={}; try{data=await r.json();}catch(_){}
  if(!r.ok){
    const e=new Error(data.error||data.message||`Error del servidor de pagos (${r.status})`);
    e.status=r.status;
    if(r.status===400||r.status===503) e.userMessage=data.error;   // mensajes pensados para el cliente
    throw e;
  }
  return data;
}
async function cargarPayPalSdk(){
  const listo=()=>window.paypal&&typeof window.paypal.createInstance==='function';
  if(listo()) return window.paypal;
  if(window.paypalSdkReady) await Promise.race([window.paypalSdkReady,esperar(15000)]);
  if(listo()) return window.paypal;
  throw new Error('El SDK de PayPal no se ha cargado');
}
async function obtenerSdk(tipo){
  const hit=CHK.sdk[tipo];
  if(hit&&Date.now()-hit.ts<10*60*1000) return hit;   // el token caduca a los 15 min
  let fase='sdk';
  try{
    const sdk=await cargarPayPalSdk();
    fase='token';
    const t=await paypalBackend('/paypal-auth');
    const clientToken=t.accessToken||t.clientToken;
    if(!clientToken) throw new Error('PayPal no ha devuelto el token de cliente');
    fase='createInstance';
    // Botón amarillo = 'paypal-payments'; botón negro de tarjeta (ventana oficial de PayPal) = 'paypal-guest-payments'.
    const inst=await sdk.createInstance({clientToken,components:[tipo==='tarjeta'?'paypal-guest-payments':'paypal-payments'],pageType:'checkout'});
    // La comprobación de elegibilidad es solo informativa: si PayPal la rechaza (p. ej. 403) NO se bloquea el pago;
    // los botones se muestran igualmente y PayPal validará todo al abrir la ventana de pago.
    let methods=null;
    fase='elegibilidad';
    try{ methods=await inst.findEligibleMethods({currencyCode:'EUR'}); }
    catch(e){ console.warn('PayPal: no se pudo comprobar la elegibilidad; se muestran los botones igualmente.',e&&e.message); }
    CHK.sdk[tipo]={inst,methods,ts:Date.now()};
    return CHK.sdk[tipo];
  }catch(e){ if(e&&typeof e==='object')e.fasePago=fase; throw e; }
}
async function crearOrdenPayPal(p,metodoPedido){
  const order=await paypalBackend('/paypal-create-order',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({items:p.items.map(i=>({id:i.id,cantidad:Number(i.cantidad)||1})),cp:p.cliente.cp,pais:'ES',numeroPedido:p.numero,metodo:metodoPedido||p.metodo})
  });
  if(!order.id) throw new Error('PayPal no ha devuelto el número de pedido');
  if(Math.abs(Number(order.total)-p.total)>0.005){
    const e=new Error('El importe calculado no coincide');
    e.userMessage=`El importe del pedido ha cambiado (ahora ${formatoEuros(Number(order.total))}). Revisa tu pedido y vuelve a intentarlo.`;
    throw e;
  }
  return order;
}
async function capturarOrden(orderID){
  let d;
  try{ d=await paypalBackend('/paypal-capture-order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderID})}); }
  catch(e){e.fase='captura';throw e;}
  if(d.status!=='COMPLETED'){const e=new Error('Estado de captura: '+d.status);e.fase='captura';throw e;}
  return d;
}

// ------------------------------------------------------------
// CHECKOUT — flujo común
// ------------------------------------------------------------
function prepararPedido(metodo){
  const fallo=m=>{mostrarError(m);verError();};
  const items=leerCarrito();
  if(!items.length){fallo('Tu carrito está vacío.');return null;}
  const cliente=datosCliente(metodo);
  const err=validarDatosCheckout(cliente,metodo);
  if(err){fallo(err);return null;}
  const sync=sincronizarPreciosCarrito(items);
  if(sync.cambios.length){fallo(sync.cambios.join(' ')+' Revisa el nuevo total y pulsa de nuevo.');renderCarrito();return null;}
  const calc=actualizarResumenCheckout(items,metodo);
  if(!esEfectivo(metodo)&&calc.tipo==='internacional'){fallo('Envío internacional — consulta el envío por WhatsApp antes de pagar.');return null;}
  if(!esEfectivo(metodo)&&calc.env===null){fallo('Introduce un código postal español válido de 5 cifras para calcular el envío.');return null;}
  const envio=calc.env||0;
  return {items,cliente,metodo,subtotal:calc.subtotal,envio,total:calc.subtotal+envio,numero:numeroPedidoActual()};
}
function cerrarPedido(p){
  CHK.terminado=true;CHK.numero=null;
  try{localStorage.setItem('arcillaHechizadaUltimoPedido',JSON.stringify({numero:p.numero,metodo:p.metodo,total:p.total}));}catch(_){}
  try{localStorage.removeItem(CART_KEY);}catch(_){}
  actualizarContadorCarrito();
}
function mostrarPagoCompletado(p,correoOk){
  const box=document.getElementById('checkout-accion');
  mostrarError('');
  if(box) box.innerHTML=`<div class="pago-instrucciones"><h3>¡Pago realizado!</h3><p>Tu pedido <strong>${escHTML(p.numero)}</strong> ha sido registrado correctamente.</p><p>Total: <strong>${formatoEuros(p.total)}</strong></p><p>Forma de pago: <strong>${escHTML(p.metodo)}</strong></p>${correoOk?'<p>Hemos enviado los datos del pedido al correo indicado.</p>':`<p>El pago se ha completado, pero no he podido enviar el correo de confirmación. Guarda tu número de pedido <strong>${escHTML(p.numero)}</strong> y escríbeme a <a href="mailto:${EMAIL}">${EMAIL}</a> si lo necesitas.</p>`}</div>`;
}
// Se llama cuando el cobro YA está capturado: nunca debe presentarse como un fallo de pago.
async function terminarPagoOnline(p,orderId){
  let correoOk=true;
  try{ await enviarPedidoFormspree(p.items,p.subtotal,p.envio,p.cliente,p.metodo,p.numero,{estado:'PAGADO a través de PayPal',paypalOrderId:orderId}); }
  catch(e){correoOk=false;console.error('Pedido cobrado, pero Formspree ha fallado:',e);}
  cerrarPedido(p);
  mostrarPagoCompletado(p,correoOk);
}
function mensajeFalloCaptura(p){
  return `El pago ha sido autorizado pero no he podido confirmar el cobro. NO repitas el pago: escríbeme por WhatsApp o a ${EMAIL} indicando el pedido ${p.numero}.`;
}
function mensajeUsuario(e,porDefecto){return (e&&e.userMessage)||porDefecto;}

async function pagarConTarjeta(sesion,btn){
  if(CHK.ocupado||CHK.terminado)return;
  const p=prepararPedido('Tarjeta'); if(!p)return;
  CHK.ocupado=true;mostrarError('');
  btn.disabled=true;btn.textContent='Procesando pago…';
  let completado=false;
  try{
    const order=await crearOrdenPayPal(p);
    const res=await sesion.submit(order.id,{billingAddress:{postalCode:p.cliente.cp,countryCode:'ES'}});
    if(res&&res.state==='succeeded'){
      const orderId=(res.data&&res.data.orderId)||order.id;
      await capturarOrden(orderId);
      completado=true;
      await terminarPagoOnline(p,orderId);
    }else if(res&&res.state==='canceled'){
      mostrarError('Has cancelado la verificación del banco. Puedes intentarlo de nuevo.');
    }else{
      console.warn('Tarjeta rechazada',res);
      mostrarError('No se ha podido procesar la tarjeta. Revisa los datos o prueba con otra tarjeta. No se ha realizado ningún cargo.');
    }
  }catch(e){
    console.error(e);
    if(e&&e.fase==='captura') mostrarError(mensajeFalloCaptura(p));
    else mostrarError(mensajeUsuario(e,'No se ha podido completar el pago con tarjeta. Inténtalo de nuevo en unos segundos.'));
  }finally{
    CHK.ocupado=false;
    if(!completado&&!CHK.terminado&&btn.isConnected){btn.disabled=false;btn.textContent='Pagar con tarjeta';}
  }
}
// Callbacks comunes de las ventanas oficiales de PayPal (botón amarillo y botón negro de tarjeta).
function callbacksPagoPopup(){
  return {
    onApprove:async(data)=>{
      const p=CHK.ctx; if(!p)return;
      try{
        await capturarOrden(data.orderId);
        await terminarPagoOnline(p,data.orderId);
      }catch(e){
        console.error(e);
        mostrarError(e&&e.fase==='captura'?mensajeFalloCaptura(p):'PayPal no ha podido completar el pago. Inténtalo de nuevo.');
      }finally{CHK.ocupado=false;}
    },
    onCancel:()=>{CHK.ocupado=false;mostrarError('Has cancelado el pago. Puedes intentarlo de nuevo cuando quieras.');},
    onError:(e)=>{console.error('PayPal',e);CHK.ocupado=false;mostrarError('PayPal no ha podido completar el pago. Inténtalo de nuevo.');},
    onWarn:(e)=>{console.warn('PayPal aviso',e);}
  };
}
function iniciarPagoPopup(sesion,metodo,metodoParaOrden){
  if(CHK.terminado)return;
  if(CHK.ocupado){mostrarError('Ya estoy abriendo el pago. Si no ves la ventana de PayPal, puede que tu navegador la haya bloqueado: permite las ventanas emergentes de esta web, o recarga la página (tu carrito se conserva) y vuelve a pulsar.');verError();return;}
  const p=prepararPedido(metodo); if(!p)return;
  CHK.ocupado=true;CHK.ctx=p;mostrarError('');
  // start() debe llamarse dentro del clic; el pedido se crea mientras se abre la ventana de PayPal.
  sesion.start({presentationMode:'auto'},crearOrdenPayPal(p,metodoParaOrden).then(o=>({orderId:o.id}))).catch(e=>{
    console.error(e);CHK.ocupado=false;
    mostrarError(mensajeUsuario(e,'No se ha podido abrir la ventana de pago. Inténtalo de nuevo.'));
  });
}
// Botón negro «Tarjeta de débito o crédito»: ventana emergente oficial y segura de PayPal (sin cajetines propios).
async function montarTarjeta(seq){
  const {inst}=await obtenerSdk('tarjeta');
  if(seq!==CHK.seq)return;
  const box=document.getElementById('paypal-payment-box'); if(!box)return;
  box.innerHTML='<paypal-basic-card-container><paypal-basic-card-button id="paypal-card-btn-ah"></paypal-basic-card-button></paypal-basic-card-container>';
  const sesion=inst.createPayPalGuestOneTimePaymentSession(callbacksPagoPopup());
  // El pedido se crea como pedido normal de PayPal (el pago con tarjeta lo gestiona la ventana oficial).
  document.getElementById('paypal-card-btn-ah').addEventListener('click',()=>iniciarPagoPopup(sesion,'Tarjeta','PayPal'));
}
// (Conservado por si se quisiera volver a los campos de tarjeta propios; ahora no se usa.)
async function montarTarjetaCardFields(seq){
  const {inst,methods}=await obtenerSdk('tarjeta');
  if(seq!==CHK.seq)return;
  const box=document.getElementById('paypal-payment-box'); if(!box)return;
  if(!methods.isEligible('advanced_cards')){
    box.innerHTML='<div class="pago-instrucciones"><h3>Tarjeta no disponible en este momento</h3><p>Ahora mismo PayPal no permite pagar con tarjeta directamente en esta tienda. Puedes elegir PayPal, Bizum o Efectivo (recogida en el taller).</p></div>';
    return;
  }
  const caja='height:48px;padding:0;overflow:hidden';
  box.innerHTML=`<div class="paypal-card-fields">
    <div class="paypal-card-title"><strong>Pago seguro con tarjeta</strong><br><span class="ayuda-cp">Procesado de forma segura por PayPal</span></div>
    <label>Nombre del titular</label><div id="paypal-card-name" style="${caja}"></div>
    <label>Número de tarjeta</label><div id="paypal-card-number" style="${caja}"></div>
    <div class="card-fields-row"><label style="margin:0 0 6px">Caducidad</label><label style="margin:0 0 6px">CVV</label></div>
    <div class="card-fields-row" style="margin-bottom:10px"><div id="paypal-card-expiry" style="${caja}"></div><div id="paypal-card-cvv" style="${caja}"></div></div>
    <button id="paypal-card-submit" class="btn btn-pagar" type="button">Pagar con tarjeta</button>
  </div>`;
  const sesion=inst.createCardFieldsOneTimePaymentSession();
  const style={input:{fontSize:'16px',fontFamily:'Inter, Arial, sans-serif',color:'#3A332C',background:'transparent',border:'none',padding:'0 12px',height:'46px'},'.invalid':{color:'#9A5325'}};
  [['paypal-card-name','name','Nombre del titular'],['paypal-card-number','number','Número de tarjeta'],['paypal-card-expiry','expiry','MM/AA'],['paypal-card-cvv','cvv','CVV']].forEach(([id,type,placeholder])=>{
    document.getElementById(id).appendChild(sesion.createCardFieldsComponent({type,placeholder,style}));
  });
  const btn=document.getElementById('paypal-card-submit');
  btn.addEventListener('click',()=>pagarConTarjeta(sesion,btn));
}
async function montarPayPal(seq){
  const {inst,methods}=await obtenerSdk('paypal');
  if(seq!==CHK.seq)return;
  const box=document.getElementById('paypal-payment-box'); if(!box)return;
  if(methods&&typeof methods.isEligible==='function'&&!methods.isEligible('paypal')){
    box.innerHTML='<div class="pago-instrucciones"><p>PayPal no está disponible para este pedido en este momento. Puedes elegir otra forma de pago.</p></div>';
    return;
  }
  box.innerHTML='<paypal-button id="paypal-btn-ah" type="pay" class="paypal-gold"></paypal-button>';
  const sesion=inst.createPayPalOneTimePaymentSession(callbacksPagoPopup());
  document.getElementById('paypal-btn-ah').addEventListener('click',()=>iniciarPagoPopup(sesion,'PayPal'));
}
function falloCargaPago(seq,e){
  console.error('No se pudo preparar el pago:',e);
  if(seq!==CHK.seq)return;
  const box=document.getElementById('paypal-payment-box'); if(!box)return;
  box.innerHTML=`<div class="pago-instrucciones"><h3>No he podido cargar el pago seguro</h3><p>Recarga la página e inténtalo de nuevo. Si el problema continúa, puedes pagar por Bizum o escribirnos por <a href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a>.</p>${/[?&]diag=1/.test(location.search)?'<p style="font-size:12px;opacity:.7">Diagnóstico: fase «'+String((e&&e.fasePago)||'?').replace(/[<>&]/g,'')+'» — '+String((e&&e.message)||e).slice(0,160).replace(/[<>&]/g,'')+'</p>':''}</div>`;
}
async function copiarTexto(t,aviso){
  try{await navigator.clipboard.writeText(t);mostrarAvisoCarrito(aviso);}catch(_){alert(t);}
}
async function confirmarPedidoSinPagoOnline(metodo){
  if(CHK.ocupado||CHK.terminado)return;
  const p=prepararPedido(metodo); if(!p)return;
  const btn=document.getElementById('btn-pagar');
  CHK.ocupado=true;mostrarError('');
  if(btn){btn.disabled=true;btn.textContent='Enviando pedido…';}
  try{
    const bizum=metodo==='Bizum';
    await enviarPedidoFormspree(p.items,p.subtotal,p.envio,p.cliente,metodo,p.numero,{estado:bizum?'PENDIENTE — esperando el Bizum del cliente':'PENDIENTE — pago en efectivo en el taller el día de la recogida'});
    cerrarPedido(p);
    const box=document.getElementById('checkout-accion');
    if(bizum){
      box.innerHTML=`<div class="pago-instrucciones">
        <h3>Pago mediante Bizum</h3>
        <p>Tu pedido <strong>${escHTML(p.numero)}</strong> está registrado. Para completarlo, haz este Bizum desde la app de tu banco:</p>
        <p><strong>Número:</strong> ${BIZUM_VISIBLE}</p>
        <p><strong>Importe:</strong> ${formatoEuros(p.total)}</p>
        <p><strong>Concepto:</strong> ${escHTML(p.numero)}</p>
        <p>El pedido quedará pendiente de confirmación hasta que reciba el Bizum. Te he enviado los datos al correo indicado.</p>
        <button type="button" class="btn btn-pagar" id="copiar-bizum">Copiar número Bizum</button>
        <button type="button" class="btn btn-pagar" id="copiar-concepto">Copiar concepto</button>
      </div>`;
      document.getElementById('copiar-bizum').addEventListener('click',()=>copiarTexto(BIZUM,'Número Bizum copiado.'));
      document.getElementById('copiar-concepto').addEventListener('click',()=>copiarTexto(p.numero,'Concepto copiado.'));
    }else{
      box.innerHTML=`<div class="pago-instrucciones">
        <h3>Pedido ${escHTML(p.numero)} recibido</h3>
        <p><strong>Pago en efectivo en el taller.</strong> El pago se efectuará el día acordado para la recogida. No se aplican gastos de envío.</p>
        <p><strong>Total a pagar: ${formatoEuros(p.total)}</strong></p>
        <p>Te he enviado la confirmación al correo indicado.</p>
      </div>`;
    }
  }catch(e){
    console.error(e);
    mostrarError('No he podido registrar tu pedido. Inténtalo de nuevo en unos segundos o escríbeme por WhatsApp.');
    if(btn&&btn.isConnected){btn.disabled=false;btn.textContent=metodo==='Bizum'?'Confirmar pedido y ver datos de Bizum':'Confirmar pedido (pago en el taller)';}
  }finally{CHK.ocupado=false;}
}
// Muestra SOLO lo que corresponde al método elegido.
function pintarAccion(metodo){
  const box=document.getElementById('checkout-accion'); if(!box||CHK.terminado)return;
  const seq=++CHK.seq;
  mostrarError('');
  if(!esEfectivo(metodo)&&!esPaisEspana(paisCheckout())){box.innerHTML='';return;}   // internacional: sin pago online
  if(metodo==='Tarjeta'||metodo==='PayPal'){
    box.innerHTML=(metodo==='Tarjeta'?`<p class="nota-tarjeta"><strong>Paga con tu tarjeta, sin necesidad de cuenta de PayPal</strong><br><span>(pago seguro procesado por PayPal)</span></p>`:'')+`<div id="paypal-payment-box"><p class="ayuda-cp">${metodo==='Tarjeta'?'Preparando tu pago con tarjeta…':'Cargando el pago seguro de PayPal…'}</p></div>`;
    (metodo==='Tarjeta'?montarTarjeta(seq):montarPayPal(seq)).catch(e=>falloCargaPago(seq,e));
  }else{
    box.innerHTML=`<button id="btn-pagar" class="btn btn-pagar" type="button">${metodo==='Bizum'?'Confirmar pedido y ver datos de Bizum':'Confirmar pedido (pago en el taller)'}</button>`;
    document.getElementById('btn-pagar').addEventListener('click',()=>confirmarPedidoSinPagoOnline(metodo));
  }
}
function pintarCamposCheckout(metodo){
  const efectivo=esEfectivo(metodo);
  const d=document.getElementById('datos-entrega');
  if(d) d.hidden=efectivo;
  const aviso=document.getElementById('aviso-efectivo');
  if(aviso) aviso.hidden=!efectivo;
  actualizarResumenCheckout(leerCarrito(),metodo);
  pintarAccion(metodo);
}
function htmlCarritoVacio(){return '<div class="carrito-vacio"><h1>Tu carrito está vacío</h1><p>Cuando encuentres algo que quieras conservar, añádelo aquí.</p><a class="btn btn-primario" href="tienda.html#categorias-tienda">Explorar la tienda</a></div>';}
function renderCarrito(){
  const root=document.getElementById('carrito-contenido');
  if(!root)return;
  document.body.classList.add('pagina-carrito');
  let c=leerCarrito();
  if(!c.length){root.innerHTML=htmlCarritoVacio();return;}
  const avisoPrecios=sincronizarPreciosCarrito(c).cambios;
  const sub=()=>subtotalCarrito(c);
  function pintar(){
    if(!c.length){root.innerHTML=htmlCarritoVacio();return;}
    const clientePrev=datosClienteCrudo();
    const metodoPrev=document.getElementById('metodo-pago')?.value||'Tarjeta';
    const subtotal=sub();
    root.innerHTML=`<div class="carrito-layout">
      <section class="carrito-ticket">
        <div class="ticket-cabecera"><span>Arcilla Hechizada</span><span>Tu pedido</span></div>
        <div class="carrito-items">${c.map((i,idx)=>`<div class="carrito-item">
          <a class="carrito-item-foto carrito-enlace-producto" href="ficha.html?id=${encodeURIComponent(i.id)}" title="Volver al producto">${i.imagen?`<img src="${escHTML(i.imagen)}" alt="${escHTML(i.nombre)}">`:'✦'}</a>
          <div class="carrito-item-info"><a class="carrito-producto-enlace" href="ficha.html?id=${encodeURIComponent(i.id)}"><h3>${escHTML(i.nombre)}</h3></a>${Object.entries(i.opciones||{}).map(([k,v])=>`<small>${escHTML(k)}: ${escHTML(v)}</small>`).join('')}<strong>${formatoEuros((Number(i.precio)||0)*(Number(i.cantidad)||1))}</strong></div>
          <div class="carrito-cantidad"><button type="button" data-action="menos" data-i="${idx}">−</button><span>${i.cantidad}</span><button type="button" data-action="mas" data-i="${idx}">+</button></div>
          <button type="button" class="carrito-eliminar" data-action="eliminar" data-i="${idx}">Eliminar</button>
        </div>`).join('')}</div>
        <div class="ticket-linea"><span>Subtotal</span><strong>${formatoEuros(subtotal)}</strong></div>
        <div class="ticket-linea envio-linea"><span>Gastos de envío</span><strong>Desde ${formatoEuros(ENVIO_TARIFAS.peninsula)}, se calcula con tu código postal</strong></div>
        <div class="ticket-total"><span>Total sin envío</span><strong>${formatoEuros(subtotal)}</strong></div>
      </section>
      <aside class="carrito-pago">
        <h2>Finalizar pedido</h2>
        <label for="cliente-nombre">Nombre y apellidos</label><input id="cliente-nombre" autocomplete="name" placeholder="Tu nombre y apellidos" value="${escHTML(clientePrev.nombre)}">
        <label for="cliente-email">Correo electrónico</label><input id="cliente-email" type="email" autocomplete="email" placeholder="tu@email.com" value="${escHTML(clientePrev.email)}">
        <label for="cliente-telefono">Teléfono</label><input id="cliente-telefono" type="tel" autocomplete="tel" placeholder="Tu teléfono" value="${escHTML(clientePrev.telefono)}">
        <div id="datos-entrega">
          <label for="cliente-pais">País</label><select id="cliente-pais" autocomplete="country">${PAISES_CHECKOUT.map(([v,n])=>`<option value="${v}"${v===(clientePrev.pais||'ES')?' selected':''}>${n}</option>`).join('')}</select>
          <label for="cliente-direccion">Dirección de entrega</label><input id="cliente-direccion" autocomplete="street-address" placeholder="Calle, número, piso..." value="${escHTML(clientePrev.direccion)}">
          <label for="cp-envio">Código postal</label><input id="cp-envio" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="Introduce tu código postal" value="${escHTML(clientePrev.cp)}">
          <p class="ayuda-cp">Introduce el código postal de entrega para calcular los gastos de envío.</p>
        </div>
        <div id="aviso-internacional" class="pago-instrucciones" hidden><h3>Envío internacional — consultar por WhatsApp</h3><p>¿Tu pedido es fuera de España?<br>Escríbeme por WhatsApp y busco contigo la forma de envío más económica para que tu pedido de Arcilla Hechizada llegue hasta ti.</p><a class="btn btn-whatsapp-producto" href="${whatsappInternacionalURL()}" target="_blank" rel="noopener">Consultar envío por WhatsApp</a></div>
        <p id="aviso-efectivo" class="pago-instrucciones" hidden>💶 <strong>Pago en efectivo en el taller.</strong><br>El pago se efectuará el día acordado para la recogida. No se aplican gastos de envío.</p>
        <label for="metodo-pago" class="label-pago">Forma de pago</label>
        <select id="metodo-pago">
          <option value="Tarjeta">💳 Tarjeta</option>
          <option value="Bizum">📲 Bizum</option>
          <option value="PayPal">🅿️ PayPal</option>
          <option value="Efectivo">💶 Efectivo</option>
        </select>
        <div class="pagos-protegidos" aria-label="Pago protegido"><strong>🔒 Pago protegido</strong><span>Los pagos con tarjeta y PayPal se gestionan de forma segura mediante PayPal.</span></div>
        <div id="checkout-accion"></div>
        <p id="pago-error" class="ayuda-cp" role="alert" hidden style="color:#9A5325;font-weight:600;font-size:.85rem;margin-top:10px"></p>
        <p class="aviso-envio">Los gastos de envío solo se aplican a pedidos con entrega. Más información en <a href="envios-y-recogida.html">Preguntas y Envíos</a>.</p>
      </aside>
    </div>`;
    root.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{
      const i=Number(b.dataset.i),a=b.dataset.action;
      if(a==='mas')c[i].cantidad++;
      if(a==='menos')c[i].cantidad=Math.max(1,c[i].cantidad-1);
      if(a==='eliminar')c.splice(i,1);
      guardarCarrito(c);pintar();
    }));
    const select=document.getElementById('metodo-pago');
    select.value=metodoPrev;
    select.addEventListener('change',()=>pintarCamposCheckout(select.value));
    ['cliente-nombre','cliente-email','cliente-telefono','cliente-direccion','cp-envio','cliente-pais'].forEach(id=>{
      document.getElementById(id)?.addEventListener(id==='cliente-pais'?'change':'input',()=>{mostrarError('');if(id==='cliente-pais')pintarCamposCheckout(select.value);else actualizarResumenCheckout(c,select.value);});
    });
    pintarCamposCheckout(select.value);
  }
  pintar();
  if(avisoPrecios.length)mostrarError(avisoPrecios.join(' '));
}
