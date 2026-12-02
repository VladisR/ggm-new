// site-popup.js
(() => {
    const TRIGGER_SELECTOR = '[data-url]';
    const ANIMATION_DURATION = 500;

    const POPUP_TEMPLATE = `
        <div class="site-popup">
            <div class="site-popup__preloader"></div>
            <div class="site-popup__container">
                <div class="site-popup__header">
                    <div class="site-popup__name">G GATE MEDIA</div>
                    <button class="site-popup__close" type="button" aria-label="Закрыть">
                        <span class="svg-icon svg-icon--cross" aria-hidden="true">
                            <svg class="svg-icon__link">
                                <use xlink:href="#cross"></use>
                            </svg>
                        </span>
                    </button>
                </div>
                <div class="site-popup__content js-popup-content"></div>
                <div class="site-popup__footer">
                    <div class="site-popup__footer-content">
                        <div class="site-popup__price js-price"></div>
                        <div class="site-popup__desc js-price-desc"></div>
                    </div>
                    <a class="site-button" href="#" title="Связаться с менеджером" aria-label="Связаться с менеджером">
                        Связаться <span class="hide-mobile">с менеджером</span>
                    </a>
                </div>
            </div>
        </div>
    `;

    let popup = null;
    let isClosing = false;
    let preloaderTimer = null;
    let currentHash = null; // хеш открытого попапа
    let hashPushed = false; // true, если запись в истории добавили мы (можно закрыть через history.back())

    function getHash() {
        return decodeURIComponent(location.hash.slice(1));
    }

    function findTrigger(hash) {
        return document.querySelector(`[data-url-hash="${CSS.escape(hash)}"]`);
    }

    async function loadContent(url) {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Не удалось загрузить ${url}: ${response.status}`);
        }

        const html = await response.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        return doc.body.innerHTML;
    }

    // Подставляет цену и описание из data-атрибутов контента в футер попапа
    function fillPrice(popupEl, contentEl) {
        const priceSource = contentEl.querySelector('[data-format-price]');
        const descSource = contentEl.querySelector('[data-format-price-desc]');

        const priceEl = popupEl.querySelector('.js-price');
        const descEl = popupEl.querySelector('.js-price-desc');

        priceEl.textContent = priceSource ? priceSource.dataset.formatPrice : '';
        descEl.textContent = descSource ? descSource.dataset.formatPriceDesc : '';
    }

    function onKeydown(e) {
        if (e.key === 'Escape') requestClose();
    }

    // Закрытие по действию пользователя (крестик, подложка, Escape)
    function requestClose() {
        if (!popup || isClosing) return;

        if (currentHash && getHash() === currentHash) {
            if (hashPushed) {
                // вернёмся на предыдущую запись, попап закроет popstate
                history.back();
                return;
            }

            // попап открыт по прямой ссылке — предыдущей записи нашей нет, просто убираем хеш
            history.replaceState(null, '', location.pathname + location.search);
        }

        closePopup();
    }

    // Закрытие с анимацией, историю не трогает
    function closePopup() {
        if (!popup || isClosing) return;

        isClosing = true;
        const closingPopup = popup;

        clearTimeout(preloaderTimer);
        document.removeEventListener('keydown', onKeydown);

        // 1. is-loaded -> анимация
        closingPopup.classList.remove('is-loaded');

        setTimeout(() => {
            // 2. is-add -> анимация
            closingPopup.classList.remove('is-add');

            setTimeout(() => {
                // 3. удаляем попап
                closingPopup.remove();
                popup = null;
                currentHash = null;
                hashPushed = false;
                isClosing = false;
                ScrollLock.enable();
            }, ANIMATION_DURATION);
        }, ANIMATION_DURATION);
    }

    async function openPopup(url, hash = null, pushed = false) {
        if (popup) return;

        currentHash = hash;
        hashPushed = pushed;

        const wrapper = document.createElement('div');
        wrapper.innerHTML = POPUP_TEMPLATE.trim();
        const currentPopup = wrapper.firstElementChild;
        popup = currentPopup;

        popup.addEventListener('click', (e) => {
            const isOverlay = e.target === currentPopup;
            const isCloseButton = e.target.closest('.site-popup__close');

            if (isOverlay || isCloseButton) requestClose();
        });

        document.body.append(popup);
        popup.offsetWidth; // reflow, чтобы transition после is-add отработал
        popup.classList.add('is-add');

        ScrollLock.disable();
        document.addEventListener('keydown', onKeydown);

        const contentEl = popup.querySelector('.js-popup-content');

        try {
            const content = await loadContent(url);

            // попап могли закрыть, пока шла загрузка
            if (popup !== currentPopup || isClosing) return;

            contentEl.innerHTML = content;
            fillPrice(currentPopup, contentEl);
            initPopupSliders();

            currentPopup.classList.add('is-loaded');

            // после анимации скрытия удаляем прелоадер
            preloaderTimer = setTimeout(() => {
                currentPopup.querySelector('.site-popup__preloader')?.remove();
            }, ANIMATION_DURATION);
        } catch (error) {
            console.error(error);
            requestClose();
        }
    }

    // Синхронизация попапа с хешем (назад/вперёд в браузере, жест назад на мобиле)
    function syncWithHash() {
        const hash = getHash();

        if (!hash) {
            closePopup();
            return;
        }

        if (popup) return;

        const trigger = findTrigger(hash);
        if (!trigger) return;

        openPopup(trigger.dataset.url, hash, true);
    }

    document.addEventListener('click', (e) => {
        const trigger = e.target.closest(TRIGGER_SELECTOR);
        if (!trigger) return;

        e.preventDefault();

        const hash = trigger.dataset.urlHash || null;
        let pushed = false;

        if (hash && getHash() !== hash) {
            history.pushState(null, '', `#${encodeURIComponent(hash)}`);
            pushed = true;
        }

        openPopup(trigger.dataset.url, hash, pushed);
    });

    window.addEventListener('popstate', syncWithHash);

    // Открытие по прямой ссылке с хешем
    const initialHash = getHash();

    if (initialHash) {
        const trigger = findTrigger(initialHash);

        if (trigger) openPopup(trigger.dataset.url, initialHash, false);
    }
})();
