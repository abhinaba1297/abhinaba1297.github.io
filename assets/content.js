/* Public content renderer. Editable JSON is treated as data, not code. */
(function () {
  'use strict';
  const str = x => typeof x === 'string' ? x : '';
  const esc = x => str(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arr = x => Array.isArray(x) ? x.filter(v => v && typeof v === 'object') : [];
  function url(x, media=false) {
    const s = str(x).trim();
    // CMS uploads can contain Unicode, spaces and punctuation in their filenames.
    // Encode each path segment independently; never permit traversal or encoded separators.
    if (s.startsWith('/assets/')) {
      try {
        const parts = s.slice('/assets/'.length).split('/').map(part => {
          let decoded;
          try { decoded = decodeURIComponent(part); } catch { decoded = part; }
          if (!decoded || decoded === '.' || decoded === '..' || /[\/\\\x00-\x1f\x7f]/.test(decoded) || /%(?:2e|2f|5c)/i.test(decoded)) throw Error('Invalid asset path');
          return encodeURIComponent(decoded);
        });
        return '/assets/' + parts.join('/');
      } catch { return ''; }
    }
    if (media) return '';
    try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; }
  }
  const external = (href,label,cls='text-link') => url(href) ? '<a class="'+cls+'" href="'+esc(url(href))+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'<span aria-hidden="true" class="arrow">↗</span></a>' : '';
  const linkedTitle = x => url(x.url) ? external(x.url,x.title) : esc(x.title);
  const paras = x => str(x).trim().split(/\n\s*\n/).filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('');
  function profile(p) {
    return '<div class="intro-copy">'+paras(p.intro)+paras(p.doctoral)+(p.plain?'<p class="plain-language">'+esc(p.plain)+'</p>':'')+
      (arr(p.affiliations).length?'<div class="affiliations"><span class="section-kicker">'+esc(p.affiliationIntro || 'Research affiliations')+'</span><div class="link-row">'+arr(p.affiliations).map(x=>external(x.url,x.label,'link-chip')).join('')+'</div></div>':'')+'</div>';
  }
  function about(p) { return p.background?'<h2>Beyond the lab</h2>'+paras(p.background):''; }
  function location(p) {
    return p.location?'<div class="location"><span class="section-kicker">Work location</span><strong>'+esc(p.location)+'</strong>'+(p.address?'<span>'+esc(p.address)+'</span>':'')+external(p.locationUrl,'Directions')+'</div>':'';
  }
  function news(d,limit) {
    return arr(d.stories).slice(0,limit).map(x=>'<article><time>'+esc(x.period)+'</time><div class="story-body"><div>'+esc(x.title)+'</div>'+external(x.url,x.linkLabel || 'Read more','link-chip')+'</div>'+
      (url(x.photo,true)?'<figure class="news-photo"><a href="'+esc(url(x.photo,true))+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(url(x.photo,true))+'" loading="lazy" alt="'+esc(x.caption || x.title)+'"></a>'+(x.caption?'<figcaption>'+esc(x.caption)+'</figcaption>':'')+'</figure>':'')+'</article>').join('');
  }
  function figure(x,i) {
    const src=url(x.photo,true);
    return '<figure class="research-slide" data-slide="'+i+'"><a class="figure-full" href="'+esc(src)+'" target="_blank" rel="noopener noreferrer" aria-label="Open image '+(i+1)+' in full size"><img src="'+esc(src)+'" alt="'+esc(x.alt || x.caption || 'Research image')+'" loading="lazy"></a><figcaption>'+esc(x.caption)+external(x.source,'Source')+'</figcaption></figure>';
  }
  function carousel(figs,id) {
    if (!figs.length) return '';
    return '<div class="research-media'+(figs.length>1?' has-carousel':'')+'"><div class="figure-track" id="'+id+'" tabindex="0" aria-label="Research figures">'+figs.map(figure).join('')+'</div>'+
      (figs.length>1?'<div class="carousel-controls" aria-label="Figure navigation"><button type="button" data-step="-1" aria-controls="'+id+'" aria-label="Previous figure">←</button><span class="slide-count" aria-live="polite">1 / '+figs.length+'</span><button type="button" data-step="1" aria-controls="'+id+'" aria-label="Next figure">→</button></div>':'')+'</div>';
  }
  function projects(d) {
    return arr(d.projects).map((x,i)=>{
      let figs=arr(x.figures).filter(f=>url(f.photo,true)); if(!figs.length && url(x.photo,true)) figs=[{photo:x.photo,caption:x.caption}];
      let links=arr(x.links); if(!links.length && url(x.url)) links=[{url:x.url,label:'Explore the work'}];
      return '<article class="project'+(figs.length?'':' no-media')+'"><div class="project-copy"><div class="project-meta">'+(x.category?'<small>'+esc(x.category)+'</small>':'')+(x.period?'<span class="period-pill">'+esc(x.period)+'</span>':'')+'</div><h2>'+esc(x.title)+'</h2>'+paras(x.details)+'<div class="link-row">'+links.map(l=>external(l.url,l.label || 'Explore the work','link-chip')).join('')+'</div></div>'+carousel(figs,'research-figures-'+(i+1))+'</article>';
    }).join('');
  }
  function professional(d) {
    return arr(d.sections).map(g=>'<section class="group'+(/^(selected conference talks|presentations|patent applications)$/i.test(str(g.title).trim())?' compact-list':'')+'"><h2>'+esc(g.title)+'</h2><div>'+arr(g.entries).map(x=>'<article>'+(x.period?'<time>'+esc(x.period)+'</time>':'')+'<h3>'+linkedTitle(x)+'</h3>'+paras(x.details)+(Array.isArray(x.bullets)&&x.bullets.some(v=>str(v).trim())?'<ul class="detail-list">'+x.bullets.filter(v=>str(v).trim()).map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul>':'')+'</article>').join('')+'</div></section>').join('');
  }
  function publications(d) { return arr(d.papers).map(x=>'<article class="entry"><time>'+esc(x.period)+'</time><div><small>'+esc(x.category)+'</small><h3>'+linkedTitle(x)+'</h3>'+paras(x.details)+'</div></article>').join(''); }
  function gallery(d) {return arr(d.photos).filter(x=>url(x.photo,true)).map(x=>'<figure><a href="'+esc(url(x.photo,true))+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(url(x.photo,true))+'" alt="'+esc(x.title)+'" loading="lazy"></a><figcaption><h3>'+esc(x.title)+'</h3>'+esc(x.caption)+' '+external(x.url,'Source')+'</figcaption></figure>').join('');}
  const api={profile,about,location,news,projects,professional,publications,gallery,esc,url};
  if (typeof module === 'object' && module.exports) { module.exports=api; return; }
  const page=document.currentScript.dataset.page;
  const q=s=>document.querySelector(s);
  function set(s,html){const node=q(s); if(node)node.innerHTML=html;}
  function metadata(entity) {const script=q('script[type="application/ld+json"]'); if(!script)return; const data=JSON.parse(script.textContent); if(data.mainEntity)Object.assign(data.mainEntity,entity); script.textContent=JSON.stringify(data);}
  function carousels(){
    document.querySelectorAll('.has-carousel').forEach(root=>{
      if(root.dataset.ready)return; root.dataset.ready='true';
      const track=root.querySelector('.figure-track'), slides=[...track.querySelectorAll('.research-slide')], prev=root.querySelector('[data-step="-1"]'), next=root.querySelector('[data-step="1"]'), count=root.querySelector('.slide-count');
      function index(){const left=track.getBoundingClientRect().left;return slides.reduce((best,s,i)=>Math.abs(s.getBoundingClientRect().left-left)<Math.abs(slides[best].getBoundingClientRect().left-left)?i:best,0);}
      function update(){const i=index();count.textContent=(i+1)+' / '+slides.length;prev.disabled=i===0;next.disabled=i===slides.length-1;}
      function go(i){i=Math.max(0,Math.min(slides.length-1,i));track.scrollTo({left:track.scrollLeft+slides[i].getBoundingClientRect().left-track.getBoundingClientRect().left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
      prev.addEventListener('click',()=>go(index()-1));next.addEventListener('click',()=>go(index()+1));track.addEventListener('scroll',update,{passive:true});
      track.addEventListener('keydown',e=>{if(e.target!==track)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(index()+(e.key==='ArrowRight'?1:-1));}});update();
    });
  }
  const render={
    profile(p){
      if(!str(p.email)||!str(p.position)||!str(p.intro))throw Error('Incomplete profile');
      document.querySelectorAll('a[href^="mailto:"]').forEach(a=>a.href='mailto:'+p.email);
      if(q('footer .footer-email'))q('footer .footer-email').textContent=p.email;
      if(url(p.cv))document.querySelectorAll('.cv a').forEach(a=>a.href=url(p.cv));
      set('.footer-location',location(p));
      if(page!=='home')return;
      q('.intro .eyebrow').replaceChildren(document.createElement('i'),p.institution);q('.position').textContent=p.position;
      set('.intro-content',profile(p));set('.about-copy',about(p));q('.about-copy').hidden=!p.background;
      const img=q('.portrait img');if(url(p.portrait,true))img.src=url(p.portrait,true);
      metadata({jobTitle:p.position,affiliation:{'@type':'Organization',name:p.institution},image:img.src,description:p.intro});
      const desc=q('meta[name="description"]'); if(desc)desc.content=p.intro;
    },
    news(d){if(!Array.isArray(d.stories))throw Error('Missing stories');set('.stories',news(d,page==='home'?3:undefined));},
    research(d){if(!Array.isArray(d.projects))throw Error('Missing projects');set('.project-list',projects(d));carousels();},
    professional(d){if(!Array.isArray(d.sections))throw Error('Missing sections');set('.professional-list',professional(d));},
    publications(d){if(!Array.isArray(d.papers))throw Error('Missing papers');set('.publication-list',publications(d));metadata({itemListElement:arr(d.papers).map((x,i)=>({'@type':'ListItem',position:i+1,item:{'@type':'ScholarlyArticle',name:x.title,url:url(x.url)||undefined}}))});},
    gallery(d){if(!Array.isArray(d.photos))throw Error('Missing photographs');set('.gallery',gallery(d));q('.personal').textContent=d.intro || '';}
  };
  carousels();
  for(const key of ['profile',page==='home'?'news':page])fetch('/_data/'+key+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(render[key]).catch(e=>console.warn('CMS:',key,e));
})();
