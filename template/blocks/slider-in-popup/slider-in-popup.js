// slider-in-popup.js
function initPopupSliders() {
  document.querySelectorAll('.js-slider-in-popup').forEach((slider) => {
    if (!slider.swiper) {
      new Swiper(slider, {
        slidesPerView: 'auto',
        spaceBetween: 20,
        observer: true,
        observeParents: true,
        pagination: {
          el: '.swiper-pagination',
          clickable: true,
        },
      });
    }
  });
}
