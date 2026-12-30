const list=document.querySelector('#series-list');
const dialog=document.querySelector('#lightbox');
const dimg=dialog.querySelector('img');
const dtitle=dialog.querySelector('strong');
const dmeta=dialog.querySelector('span');
const archiveView=document.body.dataset.portfolioView==='archive';

const chunkSets={};
const imageCache=new Map();

const seriesDescriptions={
  'duck-stories':'У моих родителей как-то завелись на участке испанские слизни. Они боролись с ними много лет, но безуспешно, и в итоге решили перейти к радикальным мерам: завести стаю индийских бегунков. Это такая порода вертикальных уток.\n\nВертикальные утки очень забавные: живут дружно, всё делают вместе, а в случае опасности убегают, совершенно не глядя под ноги. Зато со слизнями справляются прекрасно!',
  'cats':'«Котики» появились из эксперимента с чернилами. При работе по сырому чернила растекаются, и контролировать их довольно сложно. То, что должно было стать стаей пегих лошадей, сначала превратилось в гепарда «Котика», а следующая попытка уже в целую «ГорстьКотов».\n\nЯ всё ещё не теряю надежды сделать картину с лошадьми, поэтому, скорее всего, серия с котами будет пополняться.',
  'route':'Работы из серии «Творческий маршрут» были сделаны специально для одноимённой выставки в Москве. Я с большим удовольствием работала с техникой трафарета и делала своеобразные портреты зданий. При этом в их окнах тоже появляется жизнь.\n\nСерия стала победителем конкурса «Творческий маршрут».',
  'white-on-black':'Серия «Белым по чёрному» появилась после пленэров с Димой Горелышевым. Мне так понравился этот способ рисования, что ещё несколько дней я практически только им и занималась. Здесь я показываю наиболее удачные работы, которые получились из этого эксперимента.',
  'black-on-white':'После работы по чёрной бумаге возвращение к белой оказалось неожиданно сильным ощущением: я буквально заново испытала удовольствие от контраста чёрной туши и белого листа.\n\nОтдельное удовольствие для меня, деревья, похожие на контурные карты. Некоторые работы серии появились в графической мастерской Димы Горелышева из задания собрать пейзаж из разных артефактов-сокровищ.',
  'paradox-city':'«Парадоксальный город» это серия на бумаге, тонированной гуашью. В этом городе повсюду что-то не так, хотя это далеко не всегда заметно с первого взгляда.',
  'supermetal':'Серия появилась по итогам пленэра с Алёшей Гельдом в пространстве «Суперметалл». Здесь я, кажется, впервые использую цветную бумагу именно как самостоятельный материал, экспериментирую с композицией и цветом и получаю огромное удовольствие от самого процесса.'
};

const loadChunkedImage=id=>{
  if(!chunkSets[id]) return Promise.resolve(null);
  if(!imageCache.has(id)){
    imageCache.set(id,Promise.all(chunkSets[id].map(path=>fetch(path).then(r=>{
      if(!r.ok) throw new Error(`Не удалось загрузить ${path}`);
      return r.text();
    }))).then(parts=>`data:image/webp;base64,${parts.join('')}`));
  }
  return imageCache.get(id);
};

const resolveImage=work=>{
  if(work.id==='whiteblack-02') return 'assets/whiteblack-02-cropped.svg';
  if(work.id==='whiteblack-03') return 'assets/whiteblack-03-cropped.svg';
  return work.image;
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
        img.alt=`Не удалось загрузить ${img.alt}`;
      });
  });
};

const galleryHtml=(works,eager)=>works.map(w=>{
  const image=resolveImage(w);
  const isChunked=Boolean(chunkSets[w.id]);
  const meta=[w.year,w.materials,w.size].filter(Boolean).join(' · ');
  const media=isChunked
    ? `<img data-chunk-id="${w.id}" alt="${escapeHtml(w.title)}" loading="${eager?'eager':'lazy'}">`
    : `<img src="${image}" alt="${escapeHtml(w.title)}" loading="${eager?'eager':'lazy'}">`;
  const description=w.description?`<p class="work-description">${escapeHtml(w.description)}</p>`:'';
  const technique=w.technique?`<p class="work-technique">${escapeHtml(w.technique)}</p>`:'';
  if(w.kind==='zine'&&w.href){
    return `<article class="work zine"><a href="${w.href}">${media}</a><div class="caption"><span>${escapeHtml(w.title)}</span><span>${escapeHtml(meta)}</span></div>${technique}${description}</article>`;
  }
  return `<article class="work"><button data-img="${isChunked?'':image}" data-chunk-id="${isChunked?w.id:''}" data-title="${escapeHtml(w.title)}" data-meta="${escapeHtml(meta)}">${media}</button><div class="caption"><span>${escapeHtml(w.title)}</span><span>${escapeHtml(meta)}</span></div>${description}</article>`;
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

fetch('content/series.json?v=20261230-portfolio2',{cache:'no-cache'})
  .then(r=>r.json())
  .then(series=>{
    const visibleSeries=series.filter(s=>!s.hidden).map(s=>({...s,works:s.works.filter(w=>!w.hidden&&w.id!=='market-03'&&Boolean(s.archived||w.archived)===archiveView)})).filter(s=>s.works.length);
    const featured=!archiveView?visibleSeries.find(s=>s.id==='artist-body'):null;
    const cardSeries=visibleSeries.filter(s=>s!==featured);

    if(featured){
      const block=document.createElement('section');
      block.className='series-feature';
      block.id=featured.id;
      const description=seriesDescriptions[featured.id]||featured.description||'';
      block.innerHTML=`<div class="series-feature-head"><span class="number">01</span><h3>${escapeHtml(featured.title)}</h3><p>${escapeHtml(description)}</p></div><div class="series-content open" id="series-works-${featured.id}"><div class="gallery gallery-three">${galleryHtml(featured.works,true)}</div></div>`;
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
      const number=String((featured?index+2:index+1)).padStart(2,'0');
      const description=seriesDescriptions[s.id]||s.description||'';
      const cover=coverWork(s.works);
      const coverImage=resolveImage(cover);
      const card=document.createElement('button');
      card.type='button';
      card.className='series-card';
      card.id=s.id;
      card.dataset.seriesId=s.id;
      card.setAttribute('aria-expanded','false');
      card.setAttribute('aria-controls',`series-works-${s.id}`);
      card.innerHTML=`<span class="series-cover"><img src="${coverImage}" alt="" loading="eager"></span><span class="series-card-copy"><span class="number">${number}</span><span class="series-card-title">${escapeHtml(s.title)}</span><span class="series-card-intro">${escapeHtml(shortIntro(description))}</span></span>`;
      grid.appendChild(card);

      const panel=document.createElement('section');
      panel.className='series-panel';
      panel.id=`series-works-${s.id}`;
      panel.dataset.seriesId=s.id;
      panel.hidden=true;
      panel.innerHTML=`<div class="series-panel-head"><span class="number">${number}</span><h3>${escapeHtml(s.title)}</h3><p>${escapeHtml(description)}</p></div><div class="gallery">${galleryHtml(s.works,false)}</div>`;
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
