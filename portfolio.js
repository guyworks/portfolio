const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = document.querySelector('#details');
const media = dialog.querySelector('.media');
const clock = document.querySelector('.location time');
const bangkok = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit'
});

function updateClock() {
  clock.textContent = bangkok.format(new Date());
}
updateClock();
setInterval(updateClock, 10000);

const projects = {
  bevita: {
    name: 'Bevita', image: 'bevita.webp',
    text: 'งานกราฟิกสำหรับแบรนด์ดูแลเส้นผมและหนังศีรษะ ครอบคลุมแบนเนอร์เว็บไซต์ งานออกแบบสื่อผลิตภัณฑ์ และงานรีทัชภาพสินค้า'
  },
  film: {
    name: '3D Character Work', image: 'film.webp',
    text: 'ตัวอย่างงานตัวละคร 3D จากโมชั่นพอร์ต Selected Works'
  },
  reel: {
    name: 'Narongrit — Selected Works', image: 'reel.webp', video: 'showreel.mp4',
    text: 'โมชั่นพอร์ตที่นำผลงานมาจัดวางด้วย Swiss typography, พื้นไล่สีแบบ mesh gradient และองค์ประกอบ 3D'
  }
};

function openProject(project) {
  const asset = document.createElement(project.video ? 'video' : 'img');
  if (project.video) {
    asset.controls = true;
    asset.playsInline = true;
    asset.poster = project.image;
  } else {
    asset.alt = project.name;
  }
  asset.src = project.video || project.image;
  dialog.querySelector('h2').textContent = project.name;
  dialog.querySelector('p').textContent = project.text;
  media.replaceChildren(asset);
  dialog.showModal();
  smoothScroll?.stop();
  if (project.video) asset.play().catch(() => {}); // Native play control remains available.
}
for (const button of document.querySelectorAll('[data-project]')) {
  button.addEventListener('click', () => openProject(projects[button.dataset.project]));
}
dialog.addEventListener('close', () => {
  media.querySelector('video')?.pause();
  media.replaceChildren();
  smoothScroll?.start();
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

let smoothScroll;
function configureScrolling() {
  smoothScroll?.destroy();
  smoothScroll = null;
  if (reducedMotion.matches || !window.Lenis) return;
  smoothScroll = new Lenis({ autoRaf: true, lerp: 0.12, smoothWheel: true });
  smoothScroll.on('scroll', () => window.ScrollTrigger?.update());
  if (dialog.open) smoothScroll.stop();
}
configureScrolling();
reducedMotion.addEventListener('change', configureScrolling);
document.querySelector('.explore').addEventListener('click', event => {
  if (!smoothScroll || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  smoothScroll.scrollTo('#introduction', { duration: 2.3 });
});
