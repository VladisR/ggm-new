// // format-description.js
(() => {
    const PRICE_TAB_SELECTOR = '[data-tab-price], [data-tab-desc]';

    document.addEventListener('click', (evt) => {
        const tab = evt.target.closest(PRICE_TAB_SELECTOR);
        if (!tab) return;

        const popup = tab.closest('.site-popup');
        if (!popup) return;

        const priceEl = popup.querySelector('.js-price');
        const descEl = popup.querySelector('.js-price-desc');

        if (priceEl && tab.hasAttribute('data-tab-price')) {
            priceEl.textContent = tab.dataset.tabPrice;
        }

        if (descEl && tab.hasAttribute('data-tab-desc')) {
            descEl.textContent = tab.dataset.tabDesc;
        }
    });
})();
