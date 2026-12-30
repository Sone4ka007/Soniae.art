const list=document.querySelector('#series-list');
const dialog=document.querySelector('#lightbox');
const dimg=dialog.querySelector('img');
const dtitle=dialog.querySelector('strong');
const dmeta=dialog.querySelector('span');
const archiveView=document.body.dataset.portfolioView==='archive';

const chunkSets={};
const imageCache=new Map();

const seriesTranslations={
  'artist-books':{title:'Zines',description:'Zines about family, memory and artistic practice.'},
  'parents':{title:'Home and Loved Ones',description:'Family, home and familiar things.'},
  'houses-courtyards-gardens':{title:'Houses, Courtyards and Gardens',description:'Drawings of houses, courtyards and gardens in Saint Petersburg, Tarusa and Moscow.'},
  'duck-stories':{title:'Duck Stories',description:'Spanish slugs once appeared in my parents’ garden. They tried to get rid of them for years without much success, and eventually decided on a more radical solution: a flock of Indian Runner ducks, a breed known for its distinctive upright posture.\n\nThe ducks are incredibly funny. They live closely together, do everything as a group, and when startled, they run off without paying much attention to where they are going. They are, however, very good at dealing with slugs.'},
  'cats':{title:'Cats',description:'The Cats series grew out of an experiment with ink. When applied to wet paper, ink spreads unpredictably and becomes difficult to control. What was supposed to become a herd of piebald horses first turned into a cheetah, Cat, and the next attempt became an entire Handful of Cats.\n\nI still haven’t given up on making a painting with horses, so the cat series will most likely continue to grow.'},
  'route':{title:'Creative Route',description:'The works in the Creative Route series were created specifically for an exhibition of the same name in Moscow. I really enjoyed working with stencils and treating the buildings almost like portraits. At the same time, small signs of life begin to appear in their windows.\n\nThe series won the Creative Route competition.'},
  'white-on-black':{title:'White on Black',description:'The White on Black series began after a series of plein-air sessions with Dima Gorelyshev. I enjoyed this way of drawing so much that for several days afterwards I worked almost exclusively in this technique.\n\nHere I present the works I consider the most successful results of that experiment.'},
  'black-on-white':{title:'Black on White',description:'After working on black paper, returning to white paper felt unexpectedly intense. I rediscovered the pleasure of the contrast between black ink and a white sheet.\n\nI am particularly drawn to trees that resemble contour maps. Some of the works in this series were created in Dima Gorelyshev’s graphic workshop, as part of an exercise in constructing a landscape from different collected artefacts and treasures.'},
  'paradox-city':{title:'Paradoxical City',description:'Paradoxical City is a series made on paper tinted with gouache. In this city, something is always slightly wrong, although it is not always noticeable at first glance.'},
  'supermetal':{title:'Supermetal',description:'This series emerged from a plein-air session with Alyosha Geld at the Supermetal space. Here, I think, I used coloured paper as an independent material for the first time, experimenting with composition and colour and taking enormous pleasure in the process itself.'}
};

const workTitles={
  'duck-04':'Untitled','duck-05':'Untitled','duck-03':'Untitled','duck-01':'Untitled',
  'cats-02':'Handful of Cats','cats-01':'Cat',
  'route-01':'Tea House on Myasnitskaya Street','route-02':'Stakheev House','route-03':'Mosselprom House','route-04':'Lenin State Library','route-05':'ZIL Palace of Culture','route-06':'House with Mercuries',
  'whiteblack-02':'Timiryazev Biological Museum','whiteblack-03':'Observing Plants','whiteblack-04':'Friendship Park','whiteblack-01':'Timiryazev Biological Museum. Storage',
  'blackwhite-01':'Church in Tarakanovo','blackwhite-02':'Untitled','blackwhite-03':'Friendship Park','blackwhite-04':'Untitled','blackwhite-05':'Untitled','blackwhite-06':'Shakhmatovo','blackwhite-07':'Untitled',
  'paradox-06':'Coffee Van by the Pravda Publishing House','paradox-02':'Around Myasnitskaya Street','paradox-05':'Levoberezhny Beach, Moscow','paradox-03':'Portal by Dinamo Metro Station','paradox-04':'Winzavod','paradox-00':'Paradoxical City','paradox-01':'City Map',
  'supermetal-01':'Untitled','supermetal-02':'Untitled','supermetal-03':'Untitled'
};

const translateMaterials=value=>{
  const translations={
    'тушь, линер':'ink, fineliner',
    'чернила, карандаш':'ink, pencil',
    'трафаретная печать, карандаш, линер':'stencil print, pencil, fineliner',
    'тонированная бумага, белый карандаш, мел':'toned paper, white pencil, chalk',
    'смешанная техника':'mixed media',
    'гуашь, карандаш':'gouache, pencil',
    'гуашь, карандаши':'gouache and colored pencils on paper',
    'аппликация, акриловый маркер, карандаш, линер':'collage, acrylic marker, pencil, fineliner'
  };
  return translations[value]||value;
};

const loadChunkedImage=id=>{
  if(!chunkSets[id]) return Promise.resolve(null);
  if(!imageCache.has(id)){
    imageCache.set(id,Promise.all(chunkSets[id].map(path=>fetch(`../${path}`).then(r=>{
      if(!r.ok) throw new Error(`Could not load ${path}`);
      return r.text();
    }))).then(parts=>`data:image/webp;base64,${parts.join('')}`));
  }
  return imageCache.get(id);
};

const resolveImage=work=>{
  if(work.id==='whiteblack-02') return '../assets/whiteblack-02-cropped.svg';
  if(work.id==='whiteblack-03') return '../assets/whiteblack-03-cropped.svg';
  return `../${work.image}`;
};

const setOrientation=img=>{
  img.closest('.work').classList.add(img.naturalWidth>img.naturalHeight?'landscape':'portrait');
};

const escapeHtml=value=>String(value||'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

const coverWork=works=>works.find(w=>w.featured)||works[0];

const shortIntro=text=>{
  const clean=String(text||'').replace(/\s+/g,' ').trim();
  if(clean.length<=160) return clean;
  const cut=clean.slice(0,157);
  const stop=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '));
  return (stop>80?cut.slice(0,stop+1):cut).trim()+'…';
};

const workTitle=w=>workTitles[w.id]||w.titleEn||w.title;

const bindWorkImages=root=>{
  root.querySelectorAll('.work img:not([data-chunk-id])').forEach(img=>{
    img.complete?setOrientation(img):img.addEventListener('load',()=>setOrientation(img),{once:true});
  });
  root.querySelectorAll('img[data-chunk-id]').forEach(img=>{
    loadChunkedImage(img.dataset.chunkId)
      .then(src=>{
        img.addEventListener('load',()=>setOrientation(img),{once:true});
        img.src=src;
        if(img.complete&&img.naturalWidth) setOrientation(img);
      })
      .catch(error=>{
        console.error(error);
        img.alt=`Could not load ${img.alt}`;
      });
  });
};

const galleryHtml=(works,eager)=>works.map(w=>{
  const image=resolveImage(w);
  const isChunked=Boolean(chunkSets[w.id]);
  const title=workTitle(w);
  const meta=[w.year,w.materialsEn||translateMaterials(w.materials),w.size].filter(Boolean).join(' · ');
  const media=isChunked
    ? `<img data-chunk-id="${w.id}" alt="${escapeHtml(title)}" loading="${eager?'eager':'lazy'}">`
    : `<img src="${image}" alt="${escapeHtml(title)}" loading="${eager?'eager':'lazy'}">`;
  const description=(w.descriptionEn||w.description)?`<p class="work-description">${escapeHtml(w.descriptionEn||w.description)}</p>`:'';
  const technique=(w.techniqueEn||w.technique)?`<p class="work-technique">${escapeHtml(w.techniqueEn||w.technique)}</p>`:'';
  if(w.kind==='zine'&&(w.hrefEn||w.href)){
    return `<article class="work zine"><a href="${w.hrefEn||w.href}">${media}</a><div class="caption"><span>${escapeHtml(title)}</span><span>${escapeHtml(meta)}</span></div>${technique}${description}</article>`;
  }
  return `<article class="work"><button data-img="${isChunked?'':image}" data-chunk-id="${isChunked?w.id:''}" data-title="${escapeHtml(title)}" data-meta="${escapeHtml(meta)}">${media}</button><div class="caption"><span>${escapeHtml(title)}</span><span>${escapeHtml(meta)}</span></div>${description}</article>`;
}).join('');

const bindLightbox=()=>{
  document.querySelectorAll('.work button').forEach(b=>b.addEventListener('click',async()=>{
    try{
      const src=b.dataset.img||await loadChunkedImage(b.dataset.chunkId);
      if(!src) return;
      dimg.src=src;
      dtitle.textContent=b.dataset.title;
      dmeta.textContent=b.dataset.meta;
      dialog.showModal();
    }catch(error){
      console.error(error);
    }
  }));
};

fetch('../content/series.json?v=20261230-portfolio2',{cache:'no-cache'})
  .then(r=>r.json())
  .then(series=>{
    const visibleSeries=series.filter(s=>!s.hidden).map(s=>({...s,works:s.works.filter(w=>!w.hidden&&w.id!=='market-03'&&Boolean(s.archived||w.archived)===archiveView)})).filter(s=>s.works.length);
    const featured=!archiveView?visibleSeries.find(s=>s.id==='artist-body'):null;
    const cardSeries=visibleSeries.filter(s=>s!==featured);

    if(featured){
      const translated=seriesTranslations[featured.id]||{title:featured.titleEn||featured.title,description:featured.descriptionEn||featured.description};
      const block=document.createElement('section');
      block.className='series-feature';
      block.id=featured.id;
      block.innerHTML=`<div class="series-feature-head"><span class="number">01</span><h3>${escapeHtml(translated.title)}</h3><p>${escapeHtml(translated.description||'')}</p></div><div class="series-content open" id="series-works-${featured.id}"><div class="gallery gallery-three">${galleryHtml(featured.works,true)}</div></div>`;
      list.appendChild(block);
      bindWorkImages(block);
    }

    const grid=document.createElement('div');
    grid.className='series-grid';
    const panels=document.createElement('div');
    panels.className='series-panels';
    list.appendChild(grid);
    list.appendChild(panels);

    const closePanels=exceptId=>{
      panels.querySelectorAll('.series-panel').forEach(panel=>{
        const open=panel.dataset.seriesId===exceptId;
        panel.hidden=!open;
        panel.classList.toggle('open',open);
      });
      grid.querySelectorAll('.series-card').forEach(card=>{
        const open=card.dataset.seriesId===exceptId;
        card.classList.toggle('is-open',open);
        card.setAttribute('aria-expanded',open?'true':'false');
      });
    };

    cardSeries.forEach((s,index)=>{
      const translatedSeries=seriesTranslations[s.id]||{title:s.titleEn||s.title,description:s.descriptionEn||s.description};
      const number=String((featured?index+2:index+1)).padStart(2,'0');
      const cover=coverWork(s.works);
      const coverImage=resolveImage(cover);
      const card=document.createElement('button');
      card.type='button';
      card.className='series-card';
      card.id=s.id;
      card.dataset.seriesId=s.id;
      card.setAttribute('aria-expanded','false');
      card.setAttribute('aria-controls',`series-works-${s.id}`);
      card.innerHTML=`<span class="series-cover"><img src="${coverImage}" alt="" loading="eager"></span><span class="series-card-copy"><span class="number">${number}</span><span class="series-card-title">${escapeHtml(translatedSeries.title)}</span><span class="series-card-intro">${escapeHtml(shortIntro(translatedSeries.description||''))}</span></span>`;
      grid.appendChild(card);

      const panel=document.createElement('section');
      panel.className='series-panel';
      panel.id=`series-works-${s.id}`;
      panel.dataset.seriesId=s.id;
      panel.hidden=true;
      panel.innerHTML=`<div class="series-panel-head"><span class="number">${number}</span><h3>${escapeHtml(translatedSeries.title)}</h3><p>${escapeHtml(translatedSeries.description||'')}</p></div><div class="gallery">${galleryHtml(s.works,false)}</div>`;
      panels.appendChild(panel);

      card.addEventListener('click',()=>{
        const open=card.getAttribute('aria-expanded')!=='true';
        closePanels(open?s.id:null);
        if(open){
          bindWorkImages(panel);
          panel.querySelectorAll('.work img[loading="lazy"]').forEach(img=>{img.loading='eager';});
          panel.scrollIntoView({block:'start'});
        }
      });
    });

    bindLightbox();

    if(location.hash){
      const target=document.querySelector(location.hash);
      if(target){
        if(target.classList.contains('series-card')) target.click();
        else target.scrollIntoView();
      }
    }
  });

dialog.querySelector('button').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
const mb=document.querySelector('.menu-button');
const nav=document.querySelector('.top nav');
mb.addEventListener('click',()=>{
  nav.classList.toggle('open');
  mb.setAttribute('aria-expanded',nav.classList.contains('open'));
});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')));
