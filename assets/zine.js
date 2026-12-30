const menuButton = document.querySelector('.menu-button');
const menu = document.querySelector('.top nav');

if (menuButton && menu) {
  const closeMenu = () => {
    menu.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  };

  menuButton.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('.zine-reader')?.open) closeMenu();
  });
}

const reader = document.querySelector('.zine-reader');
if (reader) {
  const pages = [...document.querySelectorAll('.zine-page-open')];
  const image = reader.querySelector('img');
  const title = reader.querySelector('strong');
  const caption = reader.querySelector('.zine-reader-status span');
  const zoomButton = reader.querySelector('.zine-reader-zoom');
  const fitLabel = document.body.dataset.zineFit || 'Fit';
  const largerLabel = document.body.dataset.zineLarger || 'Larger';
  let index = 0;

  const applyZoom = () => {
    const large = reader.classList.contains('is-large');
    if (large && image.naturalWidth) {
      image.style.width = `${image.naturalWidth}px`;
      image.style.maxWidth = 'none';
      image.style.maxHeight = 'none';
    } else {
      image.style.width = '';
      image.style.maxWidth = '';
      image.style.maxHeight = '';
    }
  };

  const showPage = nextIndex => {
    index = (nextIndex + pages.length) % pages.length;
    const page = pages[index];
    image.src = page.dataset.full;
    image.alt = page.querySelector('img')?.alt || '';
    title.textContent = `${String(index + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`;
    caption.textContent = page.dataset.caption || '';
    reader.querySelector('.zine-reader-stage').scrollTo(0, 0);
    const preload = pages[index + 1] || pages[0];
    if (preload) {
      const warm = new Image();
      warm.src = preload.dataset.full;
    }
    if (image.complete) applyZoom();
  };

  const setZoom = large => {
    reader.classList.toggle('is-large', large);
    zoomButton.textContent = large ? fitLabel : largerLabel;
    zoomButton.setAttribute('aria-pressed', String(large));
    applyZoom();
  };

  image.addEventListener('load', applyZoom);

  pages.forEach((page, pageIndex) => {
    page.addEventListener('click', () => {
      showPage(pageIndex);
      setZoom(window.matchMedia('(max-width: 760px)').matches);
      reader.showModal();
    });
  });

  reader.querySelector('.zine-reader-close').addEventListener('click', () => reader.close());
  reader.querySelector('.zine-reader-prev').addEventListener('click', () => showPage(index - 1));
  reader.querySelector('.zine-reader-next').addEventListener('click', () => showPage(index + 1));
  zoomButton.addEventListener('click', () => setZoom(!reader.classList.contains('is-large')));
  reader.addEventListener('click', event => {
    if (event.target === reader) reader.close();
  });
  reader.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showPage(index - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      showPage(index + 1);
    }
  });
}
