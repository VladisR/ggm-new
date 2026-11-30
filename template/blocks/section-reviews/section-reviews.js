// section-reviews.js
function initReviews(root) {
  const slider = root.querySelector('.section-reviews__content.swiper');
  const btnNext = root.querySelector('.section-reviews__controls .swiper-button-next');
  const btnPrev = root.querySelector('.section-reviews__controls .swiper-button-prev');
  const counter = root.querySelector('.section-reviews__controls-counter');
  const tabs = Array.from(root.querySelectorAll('.section-reviews__pagination-in button'));

  const pad = (n) => String(n).padStart(2, '0');

  const swiper = new Swiper(slider, {
    slidesPerView: 1,
    spaceBetween: 0,
    speed: 500,
    effect: 'fade',
    fadeEffect: { crossFade: true },
    allowTouchMove: true,
    navigation: {
      nextEl: btnNext,
      prevEl: btnPrev,
    },
    on: {
      init: update,
      slideChange: update,
    },
  });

  function update(sw) {
    const total = sw.slides.length;
    const current = sw.activeIndex;

    counter.textContent = `${pad(current + 1)} / ${pad(total)}`;

    tabs.forEach((tab, i) => {
      tab.classList.toggle('is-active', i === current);
    });
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => swiper.slideTo(i));
  });

  return swiper;
}

document.querySelectorAll('.section-reviews').forEach(initReviews);
