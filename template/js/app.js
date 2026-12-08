'use strict';

// Настройка Lenis исключительно для мягкого хода мыши
if (document.body.classList.contains('smooth-page')) {
    const lenis = new Lenis({
        duration: 1.2,
        smoothWheel: true,
        syncTouch: false,
        autoRaf: true
    });
};

(function (global, factory) {
    if (typeof module === "object" && typeof module.exports === "object") {
        module.exports = factory();
    } else if (typeof define === "function" && define.amd) {
        define([], factory);
    } else {
        global.ScrollLock = factory();
    }
})(typeof window !== "undefined" ? window : this, function () {
    let isLocked = false;
    const scrollKeys = [32, 33, 34, 35, 36, 37, 38, 39, 40];

    function preventDefault(e) {
        if (e.cancelable) {
            e.preventDefault();
        }
    }

    function canScroll(el) {
        if (!el || el === document || el === document.documentElement || el === document.body)
            return false;

        const style = window.getComputedStyle(el);
        const overflowY = style.overflowY;
        return (overflowY === "auto" || overflowY === "scroll") &&
               el.scrollHeight > el.clientHeight;
    }

    function findScrollableParent(el) {
        let current = el;
        while (current && current !== document.body && current !== document.documentElement) {
            if (canScroll(current)) return current;
            current = current.parentElement;
        }
        return null;
    }

    function handleWheel(e) {
        if (!isLocked) return;

        const scrollableParent = findScrollableParent(e.target);

        if (!scrollableParent) {
            // Если мы не над скроллируемым элементом — блокируем намертво
            preventDefault(e);
            return;
        }

        const delta = e.deltaY;
        const scrollTop = scrollableParent.scrollTop;
        const scrollHeight = scrollableParent.scrollHeight;
        const clientHeight = scrollableParent.clientHeight;

        // Точность в 1 пиксель для мобильных и Retina-экранов
        const isAtTop = scrollTop <= 0.5;
        const isAtBottom = (scrollHeight - scrollTop - clientHeight) <= 0.5;

        if ((delta < 0 && isAtTop) || (delta > 0 && isAtBottom)) {
            preventDefault(e);
        }
    }

    let touchStartY = 0;

    function onTouchStart(e) {
        touchStartY = e.touches[0].clientY;
    }

    function onTouchMove(e) {
        if (!isLocked) return;

        const scrollableParent = findScrollableParent(e.target);

        if (!scrollableParent) {
            preventDefault(e);
            return;
        }

        const touchY = e.touches[0].clientY;
        const deltaY = touchStartY - touchY; // положительно при скролле вниз

        const scrollTop = scrollableParent.scrollTop;
        const scrollHeight = scrollableParent.scrollHeight;
        const clientHeight = scrollableParent.clientHeight;

        const isAtTop = scrollTop <= 0.5;
        const isAtBottom = (scrollHeight - scrollTop - clientHeight) <= 0.5;

        if ((deltaY < 0 && isAtTop) || (deltaY > 0 && isAtBottom)) {
            preventDefault(e);
        }
    }

    function preventScrollKeys(e) {
        if (!isLocked) return;

        const key = e.keyCode || e.which;
        if (scrollKeys.includes(key)) {
            const active = document.activeElement;
            // Блокируем, если фокус не в инпуте и не в скролл-контейнере
            if (!findScrollableParent(active) && active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA') {
                preventDefault(e);
            }
        }
    }

    function disable() {
        if (isLocked) return;
        isLocked = true;

        window.addEventListener("wheel", handleWheel, { passive: false });
        window.addEventListener("touchstart", onTouchStart, { passive: false });
        window.addEventListener("touchmove", onTouchMove, { passive: false });
        window.addEventListener("keydown", preventScrollKeys, { passive: false });

        // Магия для iOS: предотвращаем rubber-band эффект для всего документа
        // при этом не используя overflow: hidden
        document.documentElement.style.overscrollBehavior = 'none';
        document.body.style.overscrollBehavior = 'none';
    }

    function enable() {
        if (!isLocked) return;
        isLocked = false;

        window.removeEventListener("wheel", handleWheel, { passive: false });
        window.removeEventListener("touchstart", onTouchStart, { passive: false });
        window.removeEventListener("touchmove", onTouchMove, { passive: false });
        window.removeEventListener("keydown", preventScrollKeys, { passive: false });

        document.documentElement.style.overscrollBehavior = '';
        document.body.style.overscrollBehavior = '';
    }

    return { enable, disable };
});

class SlideAccordion {
    constructor(selector, { itemSelector, bodySelector, activeClass, openedClass, closedClass, duration = 300, destroy = null } = {}) {
        if (!selector || !itemSelector || !bodySelector || !activeClass || !openedClass || !closedClass) {
            return console.error('SlideAccordion: missing required options');
        }
        Object.assign(this, { selector, itemSelector, bodySelector, activeClass, openedClass, closedClass, duration, destroy });
        this.busy = false;
        this.isDestroyed = false;
        this.mql = null;
        this.triggers = Array.from(document.querySelectorAll(this.selector));

        this.handleTriggerClick = this.handleTriggerClick.bind(this);
        this.handleMediaChange = this.handleMediaChange.bind(this);

        this.init();
    }

    init() {
        if (this.destroy) {
            this.mql = window.matchMedia(`(min-width: ${this.destroy}px)`);
            this.mql.addEventListener('change', this.handleMediaChange);

            if (this.mql.matches) {
                this.destroyInstance();
                return;
            }
        }

        this.enable();
    }

    enable() {
        this.isDestroyed = false;
        this.triggers.forEach(el => {
            el.addEventListener('click', this.handleTriggerClick);
        });
    }

    destroyInstance() {
        this.isDestroyed = true;
        this.busy = false;

        this.triggers.forEach(trigger => {
            trigger.removeEventListener('click', this.handleTriggerClick);
            trigger.classList.remove(this.activeClass);

            if (trigger.hasAttribute('aria-expanded')) {
                trigger.setAttribute('aria-expanded', 'false');
            }

            // Возвращаем исходный текст кнопки, если он был изменён через data-text
            if (trigger.hasAttribute('data-original-text')) {
                const originalText = trigger.getAttribute('data-original-text');
                trigger.setAttribute('data-text', trigger.textContent.trim());
                trigger.textContent = originalText;
                trigger.removeAttribute('data-original-text');
            }

            const item = trigger.closest(this.itemSelector);
            const body = item?.querySelector(this.bodySelector);

            if (item) {
                item.classList.remove(this.openedClass, this.closedClass);
            }

            if (body) {
                body.style.removeProperty('display');
                const propertiesToRemove = [
                    'height', 'padding-top', 'padding-bottom',
                    'margin-top', 'margin-bottom', 'overflow',
                    'transition', 'box-sizing'
                ];
                propertiesToRemove.forEach(p => body.style.removeProperty(p));
            }
        });
    }

    handleMediaChange(e) {
        if (e.matches) {
            this.destroyInstance();
        } else if (this.isDestroyed) {
            this.enable();
        }
    }

    handleTriggerClick(e) {
        if (this.isDestroyed) return;
        e.preventDefault();
        if (!this.busy) {
            this.toggle(e.currentTarget);
        }
    }

    toggle(trigger) {
        const item = trigger.closest(this.itemSelector);
        const body = item?.querySelector(this.bodySelector);
        if (!body) return;

        this.busy = true;

        // Железная проверка: если display: none в CSS, значит блок закрыт (isOpen = false)
        const isOpen = getComputedStyle(body).display !== 'none';

        trigger.classList.toggle(this.activeClass, !isOpen);

        if (!isOpen) {
            item.classList.add(this.openedClass);
            item.classList.remove(this.closedClass);
        }

        // --- Переключение aria-expanded ---
        if (trigger.hasAttribute('aria-expanded')) {
            trigger.setAttribute('aria-expanded', !isOpen);
        }

        const alternateText = trigger.getAttribute('data-text');
        if (alternateText) {
            const currentText = trigger.textContent.trim();
            if (!trigger.hasAttribute('data-original-text')) {
                trigger.setAttribute('data-original-text', currentText);
            } else {
                trigger.removeAttribute('data-original-text');
            }
            trigger.textContent = alternateText;
            trigger.setAttribute('data-text', currentText);
        }

        this.slide(body, item, !isOpen);
    }

    slide(el, item, open) {
        let targetHeight = 0;

        if (open) {
            el.style.display = 'block';
            el.style.height = 'auto';
            targetHeight = el.scrollHeight;

            // Начальное состояние перед открытием (всё в 0)
            Object.assign(el.style, {
                height: '0px',
                paddingTop: '0px',
                paddingBottom: '0px',
                marginTop: '0px',
                marginBottom: '0px',
                overflow: 'hidden',
                boxSizing: 'border-box'
            });
        } else {
            // Начальное состояние перед закрытием (фиксируем текущую высоту и отступы из CSS)
            const styles = getComputedStyle(el);
            targetHeight = el.offsetHeight;

            Object.assign(el.style, {
                height: targetHeight + 'px',
                paddingTop: styles.paddingTop,
                paddingBottom: styles.paddingBottom,
                marginTop: styles.marginTop,
                marginBottom: styles.marginBottom,
                overflow: 'hidden',
                boxSizing: 'border-box'
            });
        }

        // Принудительный reflow, чтобы браузер запомнил стартовые значения
        el.offsetHeight;

        // Включаем плавность
        el.style.transition = `height ${this.duration}ms ease, margin ${this.duration}ms ease, padding ${this.duration}ms ease`;

        if (open) {
            // Очищаем отступы, чтобы они плавно вернулись к значениям из CSS
            el.style.removeProperty('padding-top');
            el.style.removeProperty('padding-bottom');
            el.style.removeProperty('margin-top');
            el.style.removeProperty('margin-bottom');
            el.style.height = targetHeight + 'px';
        } else {
            // Плавно сводим всё в ноль
            el.style.height = '0px';
            el.style.paddingTop = '0px';
            el.style.paddingBottom = '0px';
            el.style.marginTop = '0px';
            el.style.marginBottom = '0px';
        }

        setTimeout(() => {
            if (this.isDestroyed) return;

            el.style.display = open ? 'block' : 'none';

            if (!open) {
                item.classList.remove(this.openedClass);
                item.classList.add(this.closedClass);
            }

            const propertiesToRemove = [
                'height', 'padding-top', 'padding-bottom',
                'margin-top', 'margin-bottom', 'overflow',
                'transition', 'box-sizing'
            ];
            propertiesToRemove.forEach(p => el.style.removeProperty(p));

            this.busy = false;
        }, this.duration);
    }
}

new SlideAccordion('.js-accordion-title', {
  itemSelector: '.js-accordion-item',
  bodySelector: '.js-accordion-body',
  duration:     350,
  activeClass:  'is-active',
  openedClass:  'is-opened',
  closedClass:  'is-closed',
});



new SlideAccordion('.section-tasks .js-accordion-title', {
  itemSelector: '.section-tasks .js-accordion',
  bodySelector: '.section-tasks .js-accordion-body',
  duration:     350,
  activeClass:  'is-active',
  openedClass:  'is-opened',
  closedClass:  'is-closed',
  destroy: 992
});


class ToggleComponent {
    constructor({ triggerSelector, closeSelector, targetSelector, contentSelector, activeClass = 'is-opened', hash = null }) {
        if (!triggerSelector || !targetSelector) {
            return console.error('ToggleComponent: missing required selectors');
        }
        this.triggers = document.querySelectorAll(triggerSelector);
        this.closes = closeSelector ? document.querySelectorAll(closeSelector) : [];
        this.target = document.querySelector(targetSelector);
        this.content = contentSelector ? document.querySelector(contentSelector) : null;
        this.activeClass = activeClass;

        // Превращаем имя в хэш формата '#name'
        this.hash = hash ? `#${hash.replace('#', '')}` : null;

        if (this.target) this.init();
    }

    init() {
        // Открытие
        this.triggers.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                this.open();
            });
        });

        // Закрытие по крестику
        this.closes.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                this.handleCloseActions();
            });
        });

        // Закрытие по клику ВНЕ контента
        this.target.addEventListener('click', (e) => {
            if (e.target === this.target) {
                this.handleCloseActions();
            }
        });

        // Закрытие по клавише Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.target.classList.contains(this.activeClass)) {
                this.handleCloseActions();
            }
        });

        // Следим за кнопкой НАЗАД в браузере
        if (this.hash) {
            window.addEventListener('hashchange', () => {
                if (location.hash !== this.hash && this.target.classList.contains(this.activeClass)) {
                    this.close(); // Закрываем без изменения истории, так как хэш уже ушел
                } else if (location.hash === this.hash && !this.target.classList.contains(this.activeClass)) {
                    this.open(false); // Открываем, если пользователь вставил ссылку с хэшем напрямую
                }
            });

            // Проверка при первой загрузке страницы (если ссылка сразу с хэшем)
            if (location.hash === this.hash) {
                this.open(false);
            }
        }
    }

    open(updateHash = true) {
        this.target.classList.add(this.activeClass);
        if (typeof ScrollLock !== 'undefined') ScrollLock.disable();

        // Добавляем хэш в URL, только если это вызвано кликом, а не кнопкой назад/загрузкой
        if (this.hash && updateHash && location.hash !== this.hash) {
            location.hash = this.hash;
        }
    }

    close() {
        this.target.classList.remove(this.activeClass);
        if (typeof ScrollLock !== 'undefined') ScrollLock.enable();
    }

    // Метод определяет, как именно закрывать (через историю или напрямую)
    handleCloseActions() {
        if (this.hash && location.hash === this.hash) {
            // Если хэш на месте — имитируем нажатие кнопки «Назад»
            history.back();
        } else {
            // Если хэша нет — просто убираем класс
            this.close();
        }
    }
}

document.addEventListener('DOMContentLoaded', function () {

    var header = document.querySelector('.header__content');

    function top() {
        return (header ? header.offsetHeight : 0) + 40;
    }

    if(document.querySelector('.events-grid__sidebar')) {
        window.eventsSidebar = new StickySidebar({
            sidebar: '.events-grid__sidebar',
            content: '.events-grid__content-in',
            // createWrapper: '.calendar-simple-wrap', // если нужна внутренняя обёртка
            stickySelector: '.calendar-simple',
            top: top,
            bottom: 30,
            destroySidebar: 1200
        });
    }

    if(document.querySelector('.page-grid__sidebar')) {
        window.filterSidebar = new StickySidebar({
            sidebar: '.page-grid__sidebar',
            content: '.page-grid__content',
            stickySelector: '.js-filter',
            top: top,
            bottom: 20,
            destroySidebar: 1200
        });
    }
});
