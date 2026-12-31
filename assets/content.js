// Keep the published HTML in place when CMS data is unavailable.
(() => {
  const page = document.currentScript.dataset.page;
  const q = s => document.querySelector(s);
  function el(tag, ...children) {
    const node = document.createElement(tag);
    node.append(...children.filter(x => x != null));
    return node;
  }
  const safe = url => /^https:\/\/|^\/assets\//i.test(url);
  function link(url, label) {
    if (!safe(url)) return label;
    return Object.assign(el('a', label), {href:url, target:'_blank', rel:'noreferrer'});
  }
  function photo(src, alt) {
    if (!safe(src)) throw Error('Invalid image');
    return Object.assign(el('img'), {src, alt:alt || ''});
  }
  const title = x => link(x.url, x.title);
  function section(cls, nodes) {
    const root = q('.inner');
    root.querySelectorAll(':scope > .' + cls).forEach(n => n.remove());
    root.append(...nodes.map(n => Object.assign(n,{className:cls})));
  }
  function metadata(entity) {
    const script = q('script[type="application/ld+json"]');
    const data = JSON.parse(script.textContent);
    Object.assign(data.mainEntity, entity);
    script.textContent = JSON.stringify(data);
  }
  const render = {
    profile(p) {
      if (!p.email || !p.position || !p.intro) throw Error('Incomplete profile');
      document.querySelectorAll('a[href^="mailto:"]').forEach(a => a.href = 'mailto:' + p.email);
      q('footer a').textContent = p.email;
      if (safe(p.cv)) document.querySelectorAll('a[href*="drive.google.com"]').forEach(a => a.href = p.cv);
      if (page !== 'home') return;
      q('.intro .eyebrow').replaceChildren(el('i'), p.institution);
      q('.position').textContent = p.position;
      q('.intro p').textContent = p.intro;
      const img = q('.portrait img');
      if (safe(p.portrait)) img.src = p.portrait;
      metadata({jobTitle:p.position, affiliation:{'@type':'Organization',name:p.institution}, image:img.src});
    },
    news({stories}) {
      q('.stories').replaceChildren(...stories.slice(0,page === 'home' ? 3 : undefined)
        .map(x => el('article',el('time',x.period),el('div',title(x)))));
    },
    research({projects}) {
      section('project',projects.map(x => {
        const label = el('span','Explore the work');
        label.className = 'under';
        return el('article',el('div',el('small',x.category),el('h2',x.title),el('p',x.details),
          safe(x.url) ? link(x.url,label) : null),
          x.photo ? el('figure',photo(x.photo,x.caption),el('figcaption',x.caption)) : null);
      }));
    },
    professional({sections}) {
      section('group',sections.map(g => el('section',el('h2',g.title),
        el('div',...g.entries.map(x => el('article',x.period ? el('time',x.period) : null,
          el('h3',title(x)),el('p',x.details)))))));
    },
    publications({papers}) {
      section('entry',papers.map(x => el('article',el('time',x.period),
        el('div',el('small',x.category),el('h3',title(x)),el('p',x.details)))));
      metadata({itemListElement:papers.map((x,i) => ({'@type':'ListItem',position:i+1,
        item:{'@type':'ScholarlyArticle',name:x.title,url:safe(x.url)?x.url:undefined}}))});
    },
    gallery({intro,photos}) {
      q('.gallery').replaceChildren(...photos.map(x => el('figure',link(x.photo,photo(x.photo,x.title)),
        el('figcaption',el('h3',x.title),x.caption,' ',safe(x.url)?link(x.url,'Source'):null))));
      q('.personal').textContent = intro || '';
    }
  };
  for (const key of ['profile', page === 'home' ? 'news' : page]) {
    fetch('/_data/' + key + '.json',{cache:'no-cache'})
      .then(r => { if (!r.ok) throw Error(r.status); return r.json(); })
      .then(render[key]).catch(err => console.warn('CMS:',key,err));
  }
})();