// The page around the 3D world: scroll, words, poles, breaker, films, forms, sound.
import { clamp, ss } from './engine.js';
import { STOPS } from './world.js';
const $ = i => document.getElementById(i), R = document.documentElement, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const trip = $('trip'), stage = $('stage'), end = $('end'), cv = $('gl'); let W = null;

/* ---- sound: off until asked for ---- */
let ac, hum, snd = false;
const noise = (t, f, g, type = 'bandpass') => { if (!snd) return; const b = ac.createBuffer(1, ac.sampleRate * t, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = b; q.type = type; q.frequency.value = f; v.gain.value = g; s.connect(q).connect(v).connect(ac.destination); s.start(); };
const setHum = v => { if (hum) hum.gain.setTargetAtTime(snd ? v : 0, ac.currentTime, .15); };
$('snd').onclick = () => { snd = !snd; try { if (!ac) { ac = new (self.AudioContext || self.webkitAudioContext)(); hum = ac.createGain(); hum.gain.value = 0; hum.connect(ac.destination); for (const [f, g] of [[60, .6], [120, 1], [240, .35], [360, .16]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; v.gain.value = g * .4; o.connect(v).connect(hum); o.start(); } } ac.resume(); noise(.12, 500, .5); } catch (e) { snd = false; } $('snd').textContent = snd ? 'Sound on' : 'Sound off'; $('snd').setAttribute('aria-pressed', snd); };

/* ---- scroll becomes one number. Each act gets its own share of the road ---- */
const ROAD = [1.5, 5.6, 4.6, 4.6, 2.7, 2.5, 2.3, 1.8], N = ROAD.length, SUM = ROAD.reduce((a, b) => a + b);
const toT = p => { let x = clamp(p) * SUM; for (let i = 0; i < N; i++) { if (x <= ROAD[i]) return i + x / ROAD[i]; x -= ROAD[i]; } return N; };
const toP = t => { const i = Math.min(N - 1, Math.floor(t)); return (ROAD.slice(0, i).reduce((a, b) => a + b, 0) + (t - i) * ROAD[i]) / SUM; };
const place = () => { const h = trip.offsetHeight - stage.offsetHeight; for (const m of trip.querySelectorAll('.mk')) m.style.top = m.id === 'site' ? '86px' : toP(+m.dataset.t) * h + 84 + 'px'; };
const says = [...document.querySelectorAll('.say')].map(e => ({ e, a: +e.dataset.a, b: +e.dataset.b, part: e.classList.contains('part'), o: -1 }));
const show = (e, o) => { e.style.opacity = o; e.style.visibility = o > .01 ? 'visible' : 'hidden'; };
let t = 0, tw = 0, inTrip = true, inEnd = false, last = 0, raf = 0, lit = false, slow = 0, seen = 0;

function words() {
  for (const s of says) { const w = s.part ? .012 : .035, o = clamp(Math.min((t - s.a) / w, (s.b - t) / w)); if (Math.abs(o - s.o) > .004 || o !== s.o && (o === 0 || o === 1)) { s.o = o; show(s.e, o); s.e.style.transform = calm ? '' : `translateY(${(1 - o) * (t < (s.a + s.b) / 2 ? 26 : -18)}px)`; } }
  $('hint').style.opacity = 1 - ss(.02, .10, t); $('days').textContent = W ? Math.round(730 * ss(5.14, 5.62, t)) : 730;
  /* a thin line ties each trade to its part */
  const i = STOPS.findIndex((c, k) => Math.abs(t - c) < (k < 6 ? .036 : .048)); if (i >= 0 && W) { const q = W.anchor(i), b = says.filter(s => s.part)[i].e.getBoundingClientRect(), g = stage.getBoundingClientRect(), x0 = b.left - g.left + Math.min(b.width, 420), y0 = b.top - g.top + 26, d = Math.hypot(q.x - x0, q.y - y0); $('dot').style.cssText = `opacity:1;transform:translate(${q.x}px,${q.y}px)`; $('wire').style.cssText = `opacity:.8;width:${Math.max(0, d - 8)}px;transform:translate(${x0}px,${y0}px) rotate(${Math.atan2(q.y - y0, q.x - x0)}rad)`; } else { $('dot').style.opacity = 0; $('wire').style.opacity = 0; }
  const po = t > 6.1 && t < 6.88; $('poles').style.visibility = po ? 'visible' : 'hidden'; if (po && W) { const w = stage.clientWidth; pb.forEach((b, k) => { const q = W.screen([W.poleX(k), 2, W.poleZ(k)]); b.style.left = q.x + 'px'; b.style.width = Math.max(26, w * .062) + 'px'; }); }
}
function loop(now) {
  raf = 0; if (!W || document.hidden || !(inTrip || inEnd)) return; const ms = last ? now - last : 16, dt = Math.min(ms / 1000, .05); last = now;
  const k = calm ? 1 : 1 - Math.exp(-dt * 6.5); if (Math.abs(tw - t) > 1.4) t = tw; else t += (tw - t) * k; if (Math.abs(tw - t) < .0004) t = tw;
  W.step(inTrip ? t : 0, calm ? 0 : dt); if (inTrip) words();   /* words after the picture, so labels sit on this frame's camera */ setHum(inTrip ? (t < 4.4 ? .03 : t > 7.3 && lit ? .035 : 0) : W.st.power * .03);
  /* soften the picture a little if this device is struggling, never the other way round */
  if (++seen > 40 && ms < 250) { slow = ms > 26 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24) { if (!W.st.lite && W.ratio < 1.1) { W.st.lite = 1; W.fit(W.ratio); } else if (W.ratio > .55) W.fit(Math.max(.55, W.ratio * .8)); slow = 0; seen = 0; } }
  if (!calm || t !== tw || W.dirty) { W.dirty = 0; wake(); }
}
const wake = () => { if (!raf && W) { raf = requestAnimationFrame(loop); } };
const onScroll = () => { const r = trip.getBoundingClientRect(), vh = stage.offsetHeight; tw = toT(-r.top / (r.height - vh)); inTrip = r.bottom > 0 && !self.flyHold; const f = end.getBoundingClientRect(); inEnd = !inTrip && f.top < innerHeight && f.bottom > 0;
  $('nav').parentNode.parentNode.classList.toggle('solid', r.bottom < 80 && !inEnd);
  const home = inEnd ? end : stage; if (cv.parentNode !== home && (inEnd || inTrip)) { home.prepend(cv); W?.fit(W.ratio); } if (!inTrip && !inEnd) { last = 0; setHum(0); } if (!W) words(); wake(); depth(); };

/* ---- photos, bands and price tags have real depth too ---- */
const deep = () => document.querySelectorAll('[data-k]'); let dq = 0;
const depth = () => { if (calm || dq) return; dq = 1; requestAnimationFrame(() => { dq = 0; for (const e of deep()) { const r = (e.classList.contains('tag') ? e.parentNode : e).getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) continue; const v = e.classList.contains('band') ? (r.top + r.height / 2) / innerHeight * 2 - 1 : 1 - clamp((innerHeight * 1.02 - r.top) / (innerHeight * .55)); e.style.setProperty('--k', clamp(v * (e.classList.contains('band') ? 1 : 2 - v), -1, 1).toFixed(3)); } }); };

/* ---- eleven poles, seven hot, shuffled every visit ---- */
const hot = [1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0]; for (let i = 10; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [hot[i], hot[j]] = [hot[j], hot[i]]; }
$('poles').innerHTML = hot.map((_, i) => `<button aria-label="Test pole ${i + 1}"><em></em></button>`).join(''); const pb = [...$('poles').children]; let done = 0, found = 0;
pb.forEach((b, i) => b.onclick = () => { if (b.className) return; done++; const H = hot[i]; found += H; b.className = H ? 'h' : 'c'; b.firstChild.textContent = H ? 'Hot' : 'Dead'; b.setAttribute('aria-label', `Pole ${i + 1}, ${H ? 'hot' : 'dead'}`); W?.pole(i, H); if (W) W.dirty = 1; wake(); if (H) noise(.35, 3000, .7); else noise(.06, 700, .4);
  $('say').textContent = done === 11 ? 'Seven out of eleven. This is the part owners never see.' : H ? `Pole ${i + 1} is live. That one could have killed you. ${found} hot so far.` : `Pole ${i + 1} is dead. ${11 - done} left to test.`; });

/* ---- the breaker on the real job, and main power at the end ---- */
$('big').onclick = () => { lit = !lit; $('big').setAttribute('aria-checked', lit); $('tl').textContent = lit ? 'Built in Long Beach and installed at AREA15 in Las Vegas by Rob Conover.' : 'Throw the breaker'; $('lh').textContent = lit ? "She's hot. Mind your hands." : 'Now you light one'; noise(.16, 140, 1.4, 'lowpass'); if (lit) noise(.5, 2600, .3); W?.storeOn(lit); if (W) W.dirty = 1; wake(); };
$('main').onclick = () => { const on = $('main').getAttribute('aria-checked') !== 'true'; $('main').setAttribute('aria-checked', on); $('kt').textContent = on ? 'Kill the power on your way out.' : 'Lights out. Lock it and tag it.'; noise(.16, 140, 1.4, 'lowpass'); if (W) { W.st.power = on ? 1 : 0; if (on) W.strike(); W.dirty = 1; } wake(); };

/* ---- hands on the sign ---- */
let px = 0, moved = 0, lastHit = -9, lean = 0;
cv.addEventListener('pointerdown', e => { if (!W || (inTrip && t > .8)) return; W.st.held = 1; px = e.clientX; moved = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', e => { if (!W?.st.held) return; const d = e.clientX - px; px = e.clientX; moved += Math.abs(d); W.st.yaw = clamp(W.st.yaw + d * .005, -1.05, 1.05); W.st.vy = d * .16; });
const drop = () => { if (!W?.st.held) return; W.st.held = 0; if (moved < 5 && W.st.time - lastHit > 3) { lastHit = W.st.time; W.strike(); noise(.4, 2400, .4); } }; cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
addEventListener('pointermove', e => { if (!W || calm) return; const nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2; if (e.pointerType !== 'touch') { W.st.tx = nx; W.st.ty = -ny; } if (t > 7) { W.flash(nx, ny); lean = performance.now(); } }, { passive: true });
setInterval(() => { if (W && inTrip && t > 7 && !lit && performance.now() - lean > 2500) { const s = performance.now() / 1000; W.st.beamT = [.5 + .24 * Math.sin(s * .6), .62 + .16 * Math.sin(s * .9)]; } }, 60);

/* ---- no 3D here: the long walk folds into a plain page. Keep the reader's place and give the jump links something to land on ---- */
const off = () => {
  if (R.classList.contains('no-3d')) return; self.flyOff?.(); const b = trip.getBoundingClientRect().bottom, at = says.find(s => tw <= s.b) || says[0];
  for (const m of trip.querySelectorAll('.mk[id]')) { const s = says.find(s => +m.dataset.t <= s.b), id = m.id; m.removeAttribute('id'); if (s) { const a = document.createElement('i'); a.id = id; a.className = 'at'; s.e.prepend(a); } }
  W = null; R.classList.remove('is-3d'); R.classList.add('no-3d'); R.style.overflowAnchor = 'none';
  if (b <= 100) scrollBy({ top: trip.getBoundingClientRect().bottom - b, behavior: 'instant' }); else if (tw > .4) at.e.scrollIntoView({ behavior: 'instant' });
  onScroll();
};

/* ---- start ---- */
place(); addEventListener('fly', () => onScroll()); onScroll(); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { place(); W?.fit(W.ratio); if (W) W.dirty = 1; onScroll(); spin(); });
document.addEventListener('visibilitychange', () => { last = 0; wake(); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); off(); });
(async () => {
  await self.flyReady;   /* let the street load first */
  try {
    const { createWorld } = await import('./world.js'); await Promise.race([Promise.all([document.fonts.load('900 40px "Tilt Neon"'), document.fonts.load('600 20px Barlow')]), new Promise(r => setTimeout(r, 2500))]);
    const w = await createWorld(cv, { calm, lite: matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 500 && (navigator.hardwareConcurrency || 8) <= 4 }); w.fit(Math.min(devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.35 : 1.5)); w.onLand = () => { noise(.5, 90, 2.2, 'lowpass'); noise(.4, 3200, .5); };
    w.step(tw, 0); W = w; t = tw; R.classList.add('is-3d'); onScroll(); wake(); setTimeout(() => { w.strike(); lastHit = 0; if (calm) { w.dirty = 1; wake(); } }, calm ? 0 : 650);
    w.photos('img/off.webp', 'img/on.webp').then(() => { w.dirty = 1; wake(); }).catch(() => {});
  } catch (e) { console.warn('3D is off:', e.message); off(); }
})();

/* ---- film room: a curved shelf ---- */
const reel = $('reel'), cards = [...reel.children]; let rq = 0;
const spin = () => { if (rq) return; rq = 1; requestAnimationFrame(() => { rq = 0; const c = reel.scrollLeft + reel.clientWidth / 2; for (const e of cards) { const d = clamp((e.offsetLeft + e.offsetWidth / 2 - c) / e.offsetWidth, -2.4, 2.4), s = Math.sign(d) * Math.min(1, Math.abs(d)); e.style.setProperty('--d', calm ? 0 : (s + (d - s) * .35).toFixed(3)); e.style.setProperty('--a', Math.min(1, Math.abs(d)).toFixed(3)); e.style.zIndex = 10 - Math.round(Math.abs(d) * 3); } }); };
reel.addEventListener('scroll', spin, { passive: true }); const now = () => { const c = reel.scrollLeft + reel.clientWidth / 2; return cards.reduce((b, e, i) => Math.abs(e.offsetLeft + e.offsetWidth / 2 - c) < Math.abs(cards[b].offsetLeft + cards[b].offsetWidth / 2 - c) ? i : b, 0); };
const go = i => { const e = cards[clamp(i, 0, cards.length - 1)]; reel.scrollTo({ left: e.offsetLeft + e.offsetWidth / 2 - reel.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }; $('pv').onclick = () => go(now() - 1); $('nt').onclick = () => go(now() + 1);
reel.addEventListener('keydown', e => { if (e.target === reel && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); go(now() + (e.key === 'ArrowLeft' ? -1 : 1)); } }); reel.scrollLeft = cards[1].offsetLeft + cards[1].offsetWidth / 2 - reel.clientWidth / 2; spin();

/* ---- next drop ---- */
const clock=()=>{const o={};for(const p of new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(new Date()))o[p.type]=+p.value;
  const n=Date.UTC(o.year,o.month-1,o.day,o.hour,o.minute);let d=new Date(Date.UTC(o.year,o.month-1,o.day,17));while(![1,3,5].includes(d.getUTCDay())||d<=n)d=new Date(+d+864e5);
  const m=(d-n)/6e4,D=Math.floor(m/1440),H=Math.floor(m%1440/60),M=m%60;$('next').textContent=d.toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'});$('cd').textContent='5:00 PM Pacific, in '+[D&&D+'d',(D||H)&&H+'h',M+'m'].filter(Boolean).join(' ');
  const z=d.toISOString().slice(0,10).replace(/-/g,'');$('cal').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'TradeShadow new drop',dates:`${z}T170000/${z}T171500`,ctz:'America/Los_Angeles',recur:'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR',details:'New film from TradeShadow. https://www.instagram.com/_tradeshadow'})};clock();setInterval(clock,2e4);

/* ---- front office ---- */
const TI={audit:['Do not spend yet','Signage Readiness Audit','$175','30 minutes',['A straight read on what your space actually needs','Sign types that fit your location and budget','Placement, size, and visibility, first pass','What to sort out before you ask anyone for a quote','Written readiness checklist included'],'Best if you are starting from zero.','https://gokuwolf.gumroad.com/l/najkj','audit'],
precon:['Do not build yet','Pre-Construction Consultation','$350','60 minutes',['Permitting path and the approval steps ahead of you','Electrical needs and where power has to come from','Landlord approval issues to settle early','Build and install risks that turn into delays','Permit path and budget range'],'Best if construction or a lease is already moving.','https://gokuwolf.gumroad.com/l/btwii','consultation'],
strategy:['Do not guess','Full Sign Strategy Package','$750','90 minutes',['Concept to install, mapped in the right order','Sign concept, materials, and fabrication direction','Permits, electrical, and landlord steps in one plan','Timeline and install plan, with the hard parts named up front','A full sign plan you can bid out'],'Best if you want the whole job planned in one call.','https://gokuwolf.gumroad.com/l/zjnnw','package']};
$('tags').innerHTML=Object.entries(TI).map(([k,t])=>`<article class="tag" data-k><p class="no">${t[0]}</p><p class="pr lit">${t[2]}</p><h3>${t[1]}</h3><p class="dim">${t[3]}, on a call with Rob</p><ul>${t[4].map(x=>`<li>${x}</li>`).join('')}</ul><p class="bf">${t[5]}</p><button class="btn" data-pick="${k}" aria-pressed="false">Pick the ${t[2]} ${t[7]}</button></article>`).join('');
$('tiers').insertAdjacentHTML('beforeend',Object.entries(TI).map(([k,t])=>`<label class="op"><input type="radio" name="tier" id="t-${k}" value="${k}"><span><b>${t[2]}, ${t[1]}</b>${t[3]}</span></label>`).join(''));
const mark=()=>{const v=document.querySelector('[name=tier]:checked')?.value;for(const b of $('tags').querySelectorAll('button')){const s=b.dataset.pick===v,t=TI[b.dataset.pick];b.setAttribute('aria-pressed',s);b.textContent=(s?'Picked: ':'Pick ')+'the '+t[2]+' '+t[7]}};
$('tiers').addEventListener('change',mark);$('tags').onclick=e=>{const k=e.target.dataset?.pick;if(k){$('t-'+k).checked=true;$('t-'+k).dispatchEvent(new Event('input',{bubbles:true}));mark();$('book').scrollIntoView({behavior:calm?'auto':'smooth'})}};
const val=i=>$(i).value.trim(),fail=(e,miss,ok)=>{e.hidden=!miss.length;e.textContent='Still needed: '+miss.join(', ')+'.';if(miss.length)ok.hidden=true;return miss.length};
const ready=(ok,sum,mail,txt,sub)=>{$(sum).textContent=txt;$(mail).href='mailto:Tradeshadowrob@icloud.com?subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(txt);$(ok).hidden=false;$(ok).scrollIntoView({behavior:calm?'auto':'smooth',block:'center'})};
const copy=(b,s)=>{const t=$(b).textContent;$(b).onclick=async()=>{try{await navigator.clipboard.writeText($(s).textContent);$(b).textContent='Copied'}catch(e){getSelection().selectAllChildren($(s));$(b).textContent='Selected, now copy it'}setTimeout(()=>$(b).textContent=t,2500)}};copy('bCopy','bSum');copy('sCopy','sSum');
$('bf').onsubmit=e=>{e.preventDefault();const k=document.querySelector('[name=tier]:checked')?.value,t=TI[k];
  if(fail($('bErr'),[!t&&'which call you want',!val('fName')&&'your name',!val('fBiz')&&'your business or project',!/.+@.+\..+/.test(val('fMail'))&&'a working email',!val('fTopic')&&'what the call is about',!val('fTimes')&&'times that work for you'].filter(Boolean),$('bOk')))return;
  $('bPay').href=t[6];$('bPay').textContent=`Pay ${t[2]} on Gumroad`;
  ready('bOk','bSum','bMail',['TradeShadow Front Office: booking enquiry','',`Call: ${t[2]}, ${t[1]} (${t[3]})`,'Name: '+val('fName'),'Business: '+val('fBiz'),'Email: '+val('fMail'),'','Topic:',val('fTopic'),'','Preferred times (Monday to Friday, daytime):',val('fTimes')].join('\n'),`Front Office booking: ${t[1]}, ${val('fBiz')}`)};
$('sf').onsubmit=e=>{e.preventDefault();const p=document.querySelector('[name=perm]:checked')?.value;
  if(fail($('sErr'),[!val('sName')&&'your name',!val('sCat')&&'a division',!val('sText')&&'the lesson',!p&&'your permission choice'].filter(Boolean),$('sOk')))return;
  ready('sOk','sSum','sMail',['TradeShadow Knowledge Archive: trade secret','','Name: '+val('sName'),'Shop and city: '+(val('sShop')||'Not given'),'Years in the trade: '+(val('sYears')||'Not given'),'Division: '+val('sCat'),'Permission: '+(p==='credit'?'Publish with credit':'Publish anonymous, no name and no shop'),'','The lesson:',val('sText')].join('\n'),`Trade secret: ${val('sCat')}, ${val('sName')}`)};

/* ---- menu ---- */
const nav=$('nav'),mb=$('mb'),menu=o=>{nav.classList.toggle('open',o);mb.setAttribute('aria-expanded',o);mb.textContent=o?'Close':'Menu'};mb.onclick=()=>menu(!nav.classList.contains('open'));nav.onclick=()=>menu(false);addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
depth();
