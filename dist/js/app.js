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



new SlideAccordion('.section-tasks .js-accordion', {
  itemSelector: '.section-tasks .js-accordion-item',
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

// header script

const header = document.querySelector('.header');
const headerInBlock = document.querySelector('.header__in');
const heroes = document.querySelectorAll('.hero, .hero-pricing');

if (header) {
  // Проверяем один раз при инициализации, был ли класс изначально у body
  const hasStartGhost = document.body.classList.contains('header-start-ghost');

  const update = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 0);

    if (heroes.length > 0) {
      const headerHeight = headerInBlock ? headerInBlock.offsetHeight : 0;
      const isAnyHeroPassed = Array.from(heroes).some((hero) => {
        const heroBottom = hero.getBoundingClientRect().bottom;
        return (heroBottom / 3.5) <= headerHeight;
      });

      header.classList.toggle('is-hero-passed', isAnyHeroPassed);

      if (hasStartGhost) {
        document.body.classList.toggle('header-start-ghost', !isAnyHeroPassed);
      }
    }
  };

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('load', update); // после восстановления скролла и загрузки картинок
  update(); // на случай, если скрипт выполняется уже после load
}




document.querySelectorAll('.js-search-toggle').forEach(toggle => {
    toggle.addEventListener('click', function(e) {
        e.preventDefault();

        const searchParent = this.closest('.js-search');
        if (searchParent) {
            searchParent.classList.toggle('is-opened');

            // Находим инпут внутри родителя
            const searchInput = searchParent.querySelector('input');

            if (searchInput) {
                // Добавляем класс
                searchInput.classList.add('sdsdsd');

                // Проверяем, открылся ли поиск, и ставим фокус
                if (searchParent.classList.contains('is-opened')) {
                    searchInput.focus();
                } else {
                    searchInput.blur(); // Убираем фокус, если поиск закрылся
                }
            }
        }
    });
});


document.addEventListener('click', function(e) {
    const openedSearches = document.querySelectorAll('.js-search.is-opened');

    openedSearches.forEach(search => {
        // Проверяем: кликнули ИЛИ строго по самому блоку (оверлею), ИЛИ вообще вне его
        if (e.target === search || !search.contains(e.target)) {
            search.classList.remove('is-opened');
        }
    });
});


const themeChanger = document.querySelector('.js-theme-changer');

// 1. Вспомогательные функции для кук
function setCookie(name, value, days = 30) {
    const date = new Date();
    date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = `${name}=${value}; expires=${date.toUTCString()}; path=/`;
}

function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
        return parts.pop().split(';').shift();
    }
}

// 2. Инициализация (запуск сразу при загрузке)
const savedTheme = getCookie('theme');
if (savedTheme === 'dark') {
    document.body.classList.add('is-dark-theme');
    if (themeChanger) {
        themeChanger.classList.add('is-dark');
    }
}

// 3. Обработчик клика
if (themeChanger) {
    themeChanger.addEventListener('click', (event) => {
        event.preventDefault();

        // Переключаем класс и сразу получаем новое состояние (true/false)
        const isDark = document.body.classList.toggle('is-dark-theme');

        // Синхронизируем кнопку с состоянием body
        themeChanger.classList.toggle('is-dark', isDark);

        // Пишем в куки
        setCookie('theme', isDark ? 'dark' : 'light');

        initCharts();

    });
}

const subMenus = document.querySelectorAll('li > ul');

subMenus.forEach(ul => {
    const parentLi = ul.closest('li');

    if (parentLi) {
        parentLi.classList.add('has-sublevel');
    }
});

// ai-search.js
document.addEventListener('DOMContentLoaded', () => {
    const inputField = document.getElementById('ii-input');
    const submitBtn = document.getElementById('buttonIiAction');
    const form = document.getElementById('ai-search-form-v2');

    if (!inputField || !submitBtn || !form) return;

    // --- ФОКУС С ЗАМЕРОМ ВЫСОТЫ --- //
    // Сохраняем то, что возможно уже введено в поле
    const originalValue = inputField.value;

    // Принудительно пишем текст в две строки, чтобы узнать точную высоту у этого браузера
    inputField.value = "1\n2";
    inputField.style.height = 'auto';
    const maxTwoLinesHeight = inputField.scrollHeight;

    // Возвращаем всё в исходное состояние
    inputField.value = originalValue;
    inputField.style.height = 'auto';
    // ---------------------------------

    inputField.addEventListener('input', function () {
        const textValue = this.value.trim();

        // 1. Управление кнопкой (disabled)
        submitBtn.disabled = textValue.length === 0;

        // 2. Автоматическое изменение высоты textarea
        this.style.height = 'auto';
        const currentHeight = this.scrollHeight;
        this.style.height = currentHeight + 'px';

        // 3. Проверка на 3-ю строку
        // Если текущая высота строго больше, чем высота двух строк — значит, пошла третья
        if (currentHeight > maxTwoLinesHeight) {
            form.classList.add('is-long-text');
        } else {
            form.classList.remove('is-long-text');
        }
    });
});

document.addEventListener('DOMContentLoaded', () => {
    const filterList = document.getElementById('ai-search-sources-filter');

    if (filterList) {
        filterList.addEventListener('click', (event) => {
            // Ищем ближайший элемент <li> к месту клика (чтобы клик по тексту или svg тоже засчитывался)
            const targetItem = event.target.closest('li');

            // Проверяем, что кликнули именно внутри нашего списка
            if (targetItem && filterList.contains(targetItem)) {
                targetItem.classList.toggle('is-checked');
            }
        });
    }
});

const appMain = document.querySelector('.app__main');
const breadcrumb = document.querySelector('.breadcrumb');
const aiSearch = document.querySelector('.ai-search');
const aiSearchForm = document.querySelector('.ai-search__form');

const calculateIndents = () => {
    // Безопасно берем стили, только если элементы существуют
    const appMainStyle = appMain ? window.getComputedStyle(appMain) : null;
    const breadcrumbStyle = breadcrumb ? window.getComputedStyle(breadcrumb) : null;

    const appMainTopIndent = appMainStyle ? (parseFloat(appMainStyle.paddingTop) || 0) : 0;
    const breadcrumbHeight = breadcrumb ? breadcrumb.getBoundingClientRect().height : 0;
    const breadcrumbMargin = breadcrumbStyle ? (parseFloat(breadcrumbStyle.marginBottom) || 0) : 0;
    const breadcrumbIndent = breadcrumbHeight + breadcrumbMargin;

    const aiFormIndent = aiSearchForm ? aiSearchForm.getBoundingClientRect().height + 7 : 0;

    // Записываем значения в CSS-переменные
    const root = document.documentElement;
    root.style.setProperty('--appMainTopIndent', `${appMainTopIndent}px`);
    root.style.setProperty('--breadcrumbIndent', `${breadcrumbIndent}px`);
    root.style.setProperty('--aiFormIndent', `${aiFormIndent}px`);
};

// Запускаем логику и обсервер только если на странице есть сама форма ai-search__form
if (aiSearch) {
    calculateIndents();

    const resizeObserver = new ResizeObserver(calculateIndents);
    if (appMain) resizeObserver.observe(appMain);
    if (breadcrumb) resizeObserver.observe(breadcrumb);
    resizeObserver.observe(aiSearchForm);
}

// anchors.js
document.addEventListener('DOMContentLoaded', () => {
    // Выбираем все ссылки с # или с data-anchor-target
    const anchorLinks = document.querySelectorAll('a[href^="#"], [data-anchor-target]');
    const headerIn = document.querySelector('.header__in');
    // Собираем секции, у которых есть id или data-anchor-id
    const sections = document.querySelectorAll('[id], [data-anchor-id]');

    // Вспомогательная функция: достаёт целевой ключ (приоритет у href)
    const getTargetKey = (link) => {
        const href = link.getAttribute('href');
        if (href && href.startsWith('#') && href.length > 1) {
            return href.slice(1); // убираем '#'
        }
        return link.getAttribute('data-anchor-target');
    };

    // Вспомогательная функция: ищет блок по ключу (сначала по id, затем по data-anchor-id)
    const findTargetSection = (key) => {
        if (!key) return null;
        // CSS.escape защищает от ошибок, если в id есть спецсимволы или цифры в начале
        const safeKey = CSS.escape(key);
        return document.querySelector(`#${safeKey}`) || document.querySelector(`[data-anchor-id="${safeKey}"]`);
    };

    // Вспомогательная функция: плавный скролл до элемента
    const scrollToSection = (targetElement) => {
        if (!targetElement) return;
        const headerHeight = headerIn ? headerIn.offsetHeight : 0;
        const elementPosition = targetElement.getBoundingClientRect().top + window.scrollY;
        const offsetPosition = elementPosition - headerHeight;

        window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth'
        });
    };

    // Вспомогательная функция: переключение активного класса у ссылок
    const setActiveLink = (activeKey) => {
        anchorLinks.forEach(link => {
            const linkKey = getTargetKey(link);
            link.classList.toggle('is-active', linkKey === activeKey);
        });
    };

    // 1. КЛИК ПО ССЫЛКЕ ЯКОРЯ
    anchorLinks.forEach(link => {
        link.addEventListener('click', (event) => {
            const targetKey = getTargetKey(link);
            if (!targetKey) return; // Если это просто заглушка href="#" без data-атрибута — игнорируем

            const targetElement = findTargetSection(targetKey);

            if (targetElement) {
                event.preventDefault();
                setActiveLink(targetKey);
                scrollToSection(targetElement);

                // Добавляем хеш в адресную строку без резкого прыжка страницы
                if (window.location.hash !== `#${targetKey}`) {
                    history.pushState(null, '', `#${targetKey}`);
                }
            }
        });
    });

    // 2. ОБРАБОТКА КНОПОК «НАЗАД / ВПЕРЁД» В БРАУЗЕРЕ
    window.addEventListener('popstate', () => {
        const hashKey = window.location.hash.slice(1);

        if (hashKey) {
            const targetElement = findTargetSection(hashKey);
            if (targetElement) {
                setActiveLink(hashKey);
                scrollToSection(targetElement);
            }
        } else {
            // Если вернулись в самое начало (хеш очистился) — скроллим наверх
            setActiveLink(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    // 3. ПЕРЕХОД ПО ПРЯМОЙ ССЫЛКЕ С ХЕШЕМ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ
    if (window.location.hash) {
        const initialKey = window.location.hash.slice(1);
        const initialTarget = findTargetSection(initialKey);
        if (initialTarget) {
            // Небольшая задержка, чтобы браузер успел отрендерить высоту шапки и шрифты
            setTimeout(() => {
                setActiveLink(initialKey);
                scrollToSection(initialTarget);
            }, 100);
        }
    }

    // 4. ОТСЛЕЖИВАНИЕ СКРОЛЛА (SCROLL SPY)
    if (sections.length > 0 && anchorLinks.length > 0) {
        const headerHeight = headerIn ? headerIn.offsetHeight : 0;

        // Фильтруем только те секции, на которые реально ведут наши ссылки (чтобы не цеплять лишние id на странице)
        const validKeys = new Set(Array.from(anchorLinks).map(getTargetKey).filter(Boolean));
        const trackedSections = Array.from(sections).filter(sec => {
            const secKey = sec.id || sec.getAttribute('data-anchor-id');
            return validKeys.has(secKey);
        });

        const observerOptions = {
            root: null,
            rootMargin: `-${headerHeight + 80}px 0px -40% 0px`,
            threshold: 0
        };

        const observerCallback = (entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const secKey = entry.target.id || entry.target.getAttribute('data-anchor-id');
                    setActiveLink(secKey);
                }
            });
        };

        const observer = new IntersectionObserver(observerCallback, observerOptions);
        trackedSections.forEach(section => observer.observe(section));
    }
});


// base-slider.js
document.addEventListener('DOMContentLoaded', () => {
  const sliders = document.querySelectorAll('.js-base-slider');
  if (!sliders.length) return;

  const MIN_WIDTH = 992;
  const breakpoint = window.matchMedia(`(min-width: ${MIN_WIDTH}px)`);

  sliders.forEach((sliderEl) => {
    let swiperInstance = null;

    // Ищем кнопки навигации прямо внутри текущего слайдера
    const prevBtn = sliderEl.querySelector('.swiper-button-prev');
    const nextBtn = sliderEl.querySelector('.swiper-button-next');

    const mdItems = Number(sliderEl.dataset.mdItems) || 2;

    const initSwiper = () => {
      swiperInstance = new Swiper(sliderEl, {
        watchOverflow: true,
        navigation: {
          prevEl: prevBtn,
          nextEl: nextBtn,
        },
        breakpoints: {
          992: {
            slidesPerView: 'auto',
          },
        },
      });
    };

    const handleBreakpoint = (e) => {
      if (e.matches) {
        if (!swiperInstance) {
          initSwiper();
        }
      } else {
        if (swiperInstance) {
          swiperInstance.destroy(true, true);
          swiperInstance = null;
        }
      }
    };

    handleBreakpoint(breakpoint);
    breakpoint.addEventListener('change', handleBreakpoint);
  });
});

// block-404.js
document.addEventListener('DOMContentLoaded', () => {
    const headerIn = document.querySelector('.header__in');

    if (headerIn) {

        const resizeObserver = new ResizeObserver(entries => {
            for (let entry of entries) {
                const headerHeight = entry.borderBoxSize?.[0]?.blockSize || headerIn.offsetHeight;

                document.documentElement.style.setProperty('--header-height', `${headerHeight}px`);
            }
        });

        resizeObserver.observe(headerIn);
    }
});

(function () {
  // Каждая буква = один падающий блок. '.' = пусто.
  // Как в макете: у правой «4» верхняя ячейка оторвана от стойки.
  var MAP = [
    '..........j',
    'a.b.ddd.g..',
    'a.b.e.d.g.h',
    'aab.e.f.ggh',
    '..b.e.f...h',
    '..c.eff...h'
  ];

  // Порядок падения. Блок, лежащий НИЖЕ в той же колонке, падает раньше:
  // c → b, e → d, f → d, h → j
  var DROP = ['e', 'c', 'f', 'h', 'a', 'g', 'b', 'd', 'j'];

  var G    = 80;                          // ускорение, ячеек/с²
  var STEP = 0.14;                        // интервал между стартами блоков, с
  var EASE = 'cubic-bezier(.11, 0, .5, 0)'; // ease-in quad = свободное падение

  var ROWS = MAP.length;
  var COLS = MAP[0].length;

  function init() {
    var root   = document.querySelector('.block-404');
    if (!root) return;
    var grid   = root.querySelector('.grid');
    var inner  = root.querySelector('.block-404__in');
    var number = root.querySelector('.js-number');
    if (!grid || !number) return;

    // --- блоки из MAP ---
    var cells = {};
    MAP.forEach(function (row, y) {
      row.split('').forEach(function (ch, x) {
        if (ch === '.') return;
        (cells[ch] = cells[ch] || []).push([x, y]);
      });
    });

    if (Object.keys(cells).sort().join('') !== DROP.slice().sort().join('')) {
      throw new Error('block-404: DROP не совпадает с буквами в MAP');
    }

    number.textContent = '';
    number.style.setProperty('--cols', COLS);
    number.style.setProperty('--rows', ROWS);

    var pieces = DROP.map(function (id, i) {
      var el = document.createElement('div');
      el.className = 'block-404__piece';
      cells[id].forEach(function (xy) {
        var cell = document.createElement('div');
        cell.className = 'block-404__cell';
        cell.style.setProperty('--x', xy[0]);
        cell.style.setProperty('--y', xy[1]);
        el.appendChild(cell);
      });
      number.appendChild(el);
      return {
        el: el,
        bottom: Math.max.apply(null, cells[id].map(function (xy) { return xy[1]; })) + 1, // нижняя грань, в ячейках
        delay: i * STEP
      };
    });

    // --- раскладка: размер ячейки и начало линий берём у .grid, число прилипает к линиям ---
    var c = 0;       // размер ячейки, px
    var numTop = 0;  // верх числа от верха .grid, px

    // начало линий по background-position ("50%" у center, "0%"/"0px" у 0)
    function origin(v, free) {
      var n = parseFloat(v);
      return /%$/.test(v) ? free * n / 100 : n;
    }

    function layout() {
      var cs = getComputedStyle(grid);

      // единый источник размера — background-size у .grid
      c = parseFloat(cs.backgroundSize);
      if (!(c > 0)) throw new Error('block-404: не удалось прочитать размер ячейки из .grid');

      root.style.setProperty('--c', c + 'px');
      number.style.left = '';
      number.style.top = '';

      var g = grid.getBoundingClientRect();
      var n = number.getBoundingClientRect();

      var ox = origin(cs.backgroundPositionX, g.width - c);
      var oy = origin(cs.backgroundPositionY, g.height - c);

      var x = n.left - g.left;
      var y = n.top - g.top;
      var sx = ox + Math.round((x - ox) / c) * c - x;
      var sy = oy + Math.round((y - oy) / c) * c - y;

      number.style.left = sx + 'px';
      number.style.top = sy + 'px';
      numTop = y + sy;
    }

    // --- анимация ---
    var anims = [];

    function play() {
      anims.forEach(function (a) { a.cancel(); });
      anims = pieces.map(function (p) {
        // старт: нижняя грань блока на верхнем крае .block-404
        var dist = numTop + p.bottom * c;
        var sec  = Math.sqrt(2 * (dist / c) / G);
        return p.el.animate(
          [{ transform: 'translateY(' + (-dist) + 'px)' }, { transform: 'translateY(0)' }],
          { duration: sec * 1000, delay: p.delay * 1000, easing: EASE, fill: 'backwards' }
        );
      });
    }

    layout();

    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(layout);
      ro.observe(root);
      if (inner) ro.observe(inner);
    } else {
      window.addEventListener('resize', layout);
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      play();
      number.addEventListener('click', play); // для отладки — повтор по клику, в проде удалить
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

// calendar.js

/**
 * Генерирует календарь для Swiper-слайдера.
 */
const buildSliderCalendar = (targetYear, options = {}, eventsData = {}) => {
    const container = document.querySelector('.calendar__slider-in');
    if (!container) {
        console.error('Контейнер .calendar__slider-in не найден');
        return 0;
    }

    const htmlLang = document.documentElement.lang || 'ru';
    const locale = htmlLang.startsWith('en') ? 'en-US' : 'ru-RU';

    const config = {
        includePrevYear: false,
        includeNextYear: false,
        fromMonth: null, // новое: начальный месяц периода, 'ГГГГ-ММ'
        months: 0,       // новое: сколько месяцев подряд показать
        locale,
        ...options
    };

    const now = new Date();
    const realCurrentYear = now.getFullYear();
    const realCurrentMonth = now.getMonth();

    const yearsToRender = [];
    // Период в месяцах (год * 12 + месяц); без него выводятся все месяцы выбранных лет
    let rangeStart = -Infinity;
    let rangeEnd = Infinity;
    const periodMatch = /^(\d{4})-(\d{1,2})$/.exec(String(config.fromMonth || ''));

    if (periodMatch && config.months > 0) {
        rangeStart = Number(periodMatch[1]) * 12 + (Number(periodMatch[2]) - 1);
        rangeEnd = rangeStart + Number(config.months) - 1;
        for (let year = Math.floor(rangeStart / 12); year <= Math.floor(rangeEnd / 12); year++) {
            yearsToRender.push(year);
        }
    } else {
        if (config.includePrevYear) yearsToRender.push(targetYear - 1);
        yearsToRender.push(targetYear);
        if (config.includeNextYear) yearsToRender.push(targetYear + 1);
    }

    const showYearInTitle = yearsToRender.length > 1;

    let fullHTML = '';
    let currentMonthSlideIndex = 0;
    let slideCounter = 0;

    yearsToRender.forEach(year => {
        for (let month = 0; month <= 11; month++) {
            if (year * 12 + month < rangeStart || year * 12 + month > rangeEnd) continue;

            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const firstDayOfMonth = new Date(year, month, 1);

            let monthName = new Intl.DateTimeFormat(config.locale, { month: 'long' }).format(firstDayOfMonth);
            monthName = monthName.charAt(0).toUpperCase() + monthName.slice(1);
            if (showYearInTitle) {
                monthName += ` ${year}`;
            }

            const isCurrentMonth = (year === realCurrentYear && month === realCurrentMonth);
            if (isCurrentMonth) {
                currentMonthSlideIndex = slideCounter;
            }

            const monthClasses = isCurrentMonth
                ? 'calendar__month swiper-slide calendar__month--current'
                : 'calendar__month swiper-slide';

            let monthHTML = `
                <div class="${monthClasses}">
                    <div class="calendar__month-name desktop-hidden"><span>${monthName}</span></div>
            `;

            for (let day = 1; day <= daysInMonth; day++) {
                const currentDate = new Date(year, month, day);
                const formattedDate = [
                    year,
                    String(month + 1).padStart(2, '0'),
                    String(day).padStart(2, '0')
                ].join('-');

                let dayName = new Intl.DateTimeFormat(config.locale, { weekday: 'short' }).format(currentDate);
                dayName = dayName.charAt(0).toUpperCase() + dayName.slice(1);

                const dayEvents = eventsData[formattedDate] || [];
                const hasEvents = dayEvents.length > 0;
                const isToday = isCurrentMonth && day === now.getDate();

                const dayClasses = [
                    'calendar__day',
                    ...(isToday ? ['calendar__day--today'] : []),
                    ...(hasEvents ? ['calendar__day--has-events'] : [])
                ].join(' ');

                let iconsHTML = '';
                if (hasEvents) {
                    const icons = Array(dayEvents.length).fill('<i></i>').join('\n');
                    iconsHTML = `
                        <div class="calendar__day-icons">
                            ${icons}
                        </div>`;
                }

                monthHTML += `
                    <div class="${dayClasses}" data-date="${formattedDate}">
                        <div class="calendar__day-name">${dayName}</div>
                        <div class="calendar__day-date">${day}</div>${iconsHTML}
                    </div>
                `;
            }

            monthHTML += `</div>`;
            fullHTML += monthHTML;
            slideCounter++;
        }
    });

    container.innerHTML = fullHTML;
    return currentMonthSlideIndex;
};

// --- ИНИЦИАЛИЗАЦИЯ КАЛЕНДАРЯ ---
document.addEventListener('DOMContentLoaded', () => {
    const sliderContainer = document.querySelector('.js-calendar-slider');
    if (!sliderContainer) return;

    if (typeof Swiper === 'undefined') {
        console.error('Слайдер найден, но библиотека Swiper не подключена!');
        return;
    }

    // На сайте период задаёт сервер (window.ggHomeEvents.calendar: from — начальный месяц 'ГГГГ-ММ', months — число
    // месяцев), события отмечает events-home.js. Без него (статичная вёрстка) — демо-год.
    const homeCalendar = window.ggHomeEvents && window.ggHomeEvents.calendar ? window.ggHomeEvents.calendar : null;
    const events = homeCalendar ? {} : { '2026-07-03': [1, 2, 3], '2026-07-05': [1], '2026-07-08': [1, 2] };
    const initialIndex = homeCalendar
        ? buildSliderCalendar(new Date().getFullYear(), { fromMonth: homeCalendar.from, months: parseInt(homeCalendar.months, 10) }, events)
        : buildSliderCalendar(2026, {}, events);

    const visibleMonthName = document.querySelector('.calendar__month-name.desktop-visible span');
    const allMonthsArray = Array.from(document.querySelectorAll('.calendar__month'));
    let rafId = null;

    // Функция управления классами disabled для кнопок
    const updateNavigationButtons = (swiper) => {
        const calendarRoot = sliderContainer.closest('.calendar');
        if (!calendarRoot) return;

        const prevBtn = calendarRoot.querySelector('.swiper-button-prev');
        const nextBtn = calendarRoot.querySelector('.swiper-button-next');

        const currentTranslate = swiper.getTranslate();
        const minTrans = swiper.minTranslate();
        const maxTrans = swiper.maxTranslate();
        const tolerance = 1;

        if (prevBtn) {
            if (currentTranslate >= minTrans - tolerance) {
                prevBtn.classList.add('swiper-button-disabled');
            } else {
                prevBtn.classList.remove('swiper-button-disabled');
            }
        }

        if (nextBtn) {
            if (currentTranslate <= maxTrans + tolerance) {
                nextBtn.classList.add('swiper-button-disabled');
            } else {
                nextBtn.classList.remove('swiper-button-disabled');
            }
        }
    };

    const updateVisibleMonthName = (swiperInstance) => {
        if (!sliderContainer || !allMonthsArray.length) return;

        const containerRect = sliderContainer.getBoundingClientRect();
        const visibleMonthEl = document.querySelector('.calendar__month-name.desktop-visible');
        const offsetLeftLimit = visibleMonthEl ? visibleMonthEl.getBoundingClientRect().right : containerRect.left;

        if (visibleMonthName) {
            for (let i = 0; i < allMonthsArray.length; i++) {
                const slide = allMonthsArray[i];
                const slideRect = slide.getBoundingClientRect();
                if (slideRect.left <= offsetLeftLimit + 5 && slideRect.right > offsetLeftLimit + 5) {
                    const hiddenNameEl = slide.querySelector('.calendar__month-name.desktop-hidden');
                    if (hiddenNameEl) {
                        const newText = hiddenNameEl.textContent.trim();
                        if (visibleMonthName.textContent !== newText) {
                            visibleMonthName.textContent = newText;
                        }
                    }
                    break;
                }
            }
        }

        if (swiperInstance) {
            updateNavigationButtons(swiperInstance);
        }
    };

    const startTracking = (swiper) => {
        if (rafId) return;
        const track = () => {
            updateVisibleMonthName(swiper);
            rafId = requestAnimationFrame(track);
        };
        track();
    };

    const stopTracking = (swiper) => {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        updateVisibleMonthName(swiper);
    };

    const calendarSlider = new Swiper('.js-calendar-slider', {
        initialSlide: initialIndex,
        loop: false,
        freeMode: true,
        slidesPerView: 'auto',
        allowTouchMove: true,
        on: {
            touchStart: (swiper) => startTracking(swiper),
            sliderMove: (swiper) => startTracking(swiper),
            transitionStart: (swiper) => startTracking(swiper),
            transitionEnd: (swiper) => stopTracking(swiper),
            touchEnd: function (swiper) {
                if (!swiper.animating) {
                    stopTracking(swiper);
                }
            }
        }
    });

    // Сдвигаем на сегодняшний день с учетом реальных границ, элементов и адаптива <= 992
    setTimeout(() => {
        calendarSlider.update();
        const todayEl = sliderContainer.querySelector('.calendar__day--today');
        const visibleMonthEl = document.querySelector('.calendar__month-name.desktop-visible');

        if (todayEl) {
            const containerRect = sliderContainer.getBoundingClientRect();
            const offsetLeftLimit = visibleMonthEl ? visibleMonthEl.getBoundingClientRect().right : containerRect.left;
            const todayRect = todayEl.getBoundingClientRect();
            const mediaOffset = window.innerWidth <= 992 ? 6 : 0;

            let targetTranslate = calendarSlider.getTranslate() - (todayRect.left - offsetLeftLimit) + mediaOffset;
            targetTranslate = Math.max(targetTranslate, calendarSlider.maxTranslate());
            targetTranslate = Math.min(targetTranslate, calendarSlider.minTranslate());

            calendarSlider.setTransition(0);
            calendarSlider.setTranslate(targetTranslate);
            calendarSlider.updateProgress();
        }
        updateVisibleMonthName(calendarSlider);
    }, 50);

    // ─────────────────────────────────────────────────────────────────────────
    // Постраничный скролл по клику на стрелки (со стабильным шагом и адаптивным offset)
    // ─────────────────────────────────────────────────────────────────────────
    const bindPageScroll = (swiper, prevBtnSel, nextBtnSel) => {
        const calendarRoot = sliderContainer.closest('.calendar');
        if (!calendarRoot) return;

        const btnPrevEl = calendarRoot.querySelector(prevBtnSel);
        const btnNextEl = calendarRoot.querySelector(nextBtnSel);
        let isScrolling = false;

        const scrollByPage = (direction) => {
            if (isScrolling) return;
            if (direction === -1 && btnPrevEl && btnPrevEl.classList.contains('swiper-button-disabled')) return;
            if (direction === 1 && btnNextEl && btnNextEl.classList.contains('swiper-button-disabled')) return;

            isScrolling = true;
            const allDays = Array.from(sliderContainer.querySelectorAll('.calendar__day'));
            if (!allDays.length) {
                isScrolling = false;
                return;
            }

            const containerRect = sliderContainer.getBoundingClientRect();
            const visibleMonthEl = document.querySelector('.calendar__month-name.desktop-visible');
            const offsetLeftLimit = visibleMonthEl ? visibleMonthEl.getBoundingClientRect().right : containerRect.left;

            // 1. Находим индекс дня, который сейчас строго у левого края
            let currentIndex = 0;
            let minDistance = Infinity;
            allDays.forEach((day, index) => {
                const dayRect = day.getBoundingClientRect();
                const distance = Math.abs(dayRect.left - offsetLeftLimit);
                if (distance < minDistance) {
                    minDistance = distance;
                    currentIndex = index;
                }
            });

            // 2. Вычисляем точный размер одного шага (расстояние между соседними днями)
            const firstRect = allDays[0].getBoundingClientRect();
            const secondRect = allDays[1] ? allDays[1].getBoundingClientRect() : firstRect;
            const itemWidth = secondRect.left - firstRect.left || firstRect.width || 50;

            // 3. Вычисляем количество видимых дней стабильным математическим делением
            const viewWidth = containerRect.right - offsetLeftLimit;
            let visibleDaysCount = Math.floor(viewWidth / itemWidth);
            if (visibleDaysCount < 1) visibleDaysCount = 1;

            // 4. Вычисляем целевой индекс
            let targetIndex = currentIndex + (direction * visibleDaysCount);
            targetIndex = Math.max(0, Math.min(allDays.length - 1, targetIndex));
            const targetDay = allDays[targetIndex];

            if (!targetDay) {
                isScrolling = false;
                return;
            }

            // 5. Выравниваем по левому краю с учетом адаптивного отступа <= 992
            const currentTranslate = swiper.getTranslate();
            const dayRect = targetDay.getBoundingClientRect();
            const mediaOffset = window.innerWidth <= 992 ? 6 : 0;

            let targetTranslate = currentTranslate - (dayRect.left - offsetLeftLimit) + mediaOffset;
            targetTranslate = Math.max(targetTranslate, swiper.maxTranslate());
            targetTranslate = Math.min(targetTranslate, swiper.minTranslate());

            startTracking(swiper);
            swiper.setTransition(300);
            swiper.setTranslate(targetTranslate);
            swiper.updateProgress();

            setTimeout(() => {
                swiper.setTransition(0);
                stopTracking(swiper);
                isScrolling = false;
            }, 300);
        };

        if (btnPrevEl) {
            btnPrevEl.addEventListener('click', (e) => {
                e.preventDefault();
                scrollByPage(-1);
            });
        }

        if (btnNextEl) {
            btnNextEl.addEventListener('click', (e) => {
                e.preventDefault();
                scrollByPage(1);
            });
        }
    };

    bindPageScroll(calendarSlider, '.swiper-button-prev', '.swiper-button-next');

    const resetButton = document.querySelector('.events-calendar__reset');

    // Показ/скрытие блока сброса
    const toggleResetVisibility = (isVisible) => {
        if (!resetButton) return;
        resetButton.classList.toggle('is-visible', isVisible);
    };

    // Клик по дню
    sliderContainer.addEventListener('click', (event) => {
        const clickedDay = event.target.closest('.calendar__day');
        if (clickedDay && sliderContainer.contains(clickedDay)) {
            const allCheckedDays = document.querySelectorAll('.calendar__day.is-checked');
            allCheckedDays.forEach(day => day.classList.remove('is-checked'));
            clickedDay.classList.add('is-checked');
            toggleResetVisibility(true);
            const selectedDate = clickedDay.getAttribute('data-date');
            console.log('Выбрана дата:', selectedDate);
        }
    });

    // Сброс выбора
    if (resetButton) {
        resetButton.addEventListener('click', () => {
            const allCheckedDays = document.querySelectorAll('.calendar__day.is-checked');
            allCheckedDays.forEach(day => day.classList.remove('is-checked'));
            toggleResetVisibility(false);
            console.log('Выбор даты сброшен');
        });
    }
});

// catalog.js

class CatalogSlider {
  constructor(container) {
    this.container = container;
    this.wrapper = container.querySelector('.swiper-wrapper');
    if (!this.wrapper) return;

    // Запоминаем оригинальные карточки именно внутри ЭТОГО слайдера
    this.originalCards = Array.from(this.wrapper.querySelectorAll('.entity-card'));
    if (this.originalCards.length === 0) return;

    this.mySwiper = null;
    this.resizeTimeout = null;
    this.mediaQuery = window.matchMedia('(min-width: 992px)');

    // Привязываем контекст функций, чтобы не терять custom events
    this.handleSwiper = this.handleSwiper.bind(this);
    this.updateSpaceOnResize = this.updateSpaceOnResize.bind(this);

    this.init();
  }

  init() {
    // Запускаем проверку при загрузке
    this.handleSwiper(this.mediaQuery);
    // Слушаем изменение брейкпоинта 992px
    this.mediaQuery.addEventListener('change', this.handleSwiper);
  }

  getSpace() {
    const firstCol = this.wrapper.querySelector('.swiper-col');
    if (!firstCol) return 24;
    const computedStyle = window.getComputedStyle(firstCol);
    const parsedValue = parseFloat(computedStyle.marginRight);
    return parsedValue > 0 ? parsedValue : 24;
  }

  updateSpaceOnResize() {
    if (this.mySwiper && typeof this.mySwiper.update === 'function' && this.mediaQuery.matches) {
      this.mySwiper.params.spaceBetween = this.getSpace();
      this.mySwiper.update();
    }
  }

  handleSwiper(e) {
    if (e.matches) {
      // 1. Перестраиваем HTML (группируем по 2 карточки в колонку)
      this.wrapper.innerHTML = '';
      for (let i = 0; i < this.originalCards.length; i += 2) {
        const slideCol = document.createElement('div');
        slideCol.className = 'swiper-slide swiper-col';

        slideCol.appendChild(this.originalCards[i].cloneNode(true));
        if (this.originalCards[i + 1]) {
          slideCol.appendChild(this.originalCards[i + 1].cloneNode(true));
        }
        this.wrapper.appendChild(slideCol);
      }

      const calculatedSpace = this.getSpace();

      // 2. Инициализируем конкретный Swiper
      if (!this.mySwiper) {
        // Ищем кнопки навигации именно внутри текущего контейнера-слайдера
        const nextEl = this.container.querySelector('.swiper-button-next');
        const prevEl = this.container.querySelector('.swiper-button-prev');

        this.mySwiper = new Swiper(this.container, {
          slidesPerView: 2,
          spaceBetween: calculatedSpace,
          observer: true,
          observeParents: true,
          watchSlidesProgress: true,
          navigation: {
            nextEl: nextEl || null,
            prevEl: prevEl || null,
          },
          breakpoints: {
            992: { slidesPerView: 2 },
            1200: { slidesPerView: 3 }
          }
        });

        this.resizeTimeout = setTimeout(() => {
          if (this.mySwiper && typeof this.mySwiper.update === 'function') {
            this.mySwiper.update();
          }
        }, 100);

        window.addEventListener('resize', this.updateSpaceOnResize);
      } else if (typeof this.mySwiper.update === 'function') {
        this.mySwiper.params.spaceBetween = calculatedSpace;
        this.mySwiper.update();
      }

    } else {
      // Меньше 992px — уничтожаем слайдер и возвращаем плоский список
      window.removeEventListener('resize', this.updateSpaceOnResize);
      if (this.resizeTimeout) clearTimeout(this.resizeTimeout);

      if (this.mySwiper) {
        if (typeof this.mySwiper.destroy === 'function') {
          this.mySwiper.destroy(true, true);
        }
        this.mySwiper = null;
      }

      this.wrapper.innerHTML = '';
      this.originalCards.forEach(card => this.wrapper.appendChild(card.cloneNode(true)));
    }
  }
}

// Автоматическая инициализация для всех слайдеров на странице
document.addEventListener('DOMContentLoaded', () => {
  const sliders = document.querySelectorAll('.js-catalog-slider');
  sliders.forEach(slider => new CatalogSlider(slider));
});

function syncCardRows(slider) {
  const slides = Array.from(slider.querySelectorAll('.swiper-slide'));
  const cardsBySlide = slides.map((s) =>
    Array.from(s.querySelectorAll(':scope > .entity-card'))
  );
  const rows = Math.max(0, ...cardsBySlide.map((c) => c.length));

  for (let i = 0; i < rows; i++) {
    const cards = cardsBySlide.map((c) => c[i]).filter(Boolean);

    // сброс, чтобы измерить естественную высоту
    cards.forEach((c) => (c.style.minHeight = ''));

    const max = Math.max(...cards.map((c) => c.offsetHeight));
    cards.forEach((c) => (c.style.minHeight = `${max}px`));
  }
}

document.querySelectorAll('.js-catalog-slider').forEach((slider) => {
  let raf;
  const run = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => syncCardRows(slider));
  };

  // пересчёт только при смене ширины, чтобы не уйти в цикл от собственных minHeight
  const widths = new WeakMap();
  const ro = new ResizeObserver((entries) => {
    let changed = false;
    entries.forEach((e) => {
      const w = e.contentRect.width;
      if (widths.get(e.target) !== w) {
        widths.set(e.target, w);
        changed = true;
      }
    });
    if (changed) run();
  });

  ro.observe(slider);
  slider.querySelectorAll('.swiper-slide').forEach((s) => ro.observe(s));

  run();
  document.fonts?.ready.then(run);
  window.addEventListener('load', run);
});

// custom-scrollbar.js
class CustomScrollbar {
  constructor(el) {
    this.bar    = el;
    this.thumb  = el.querySelector('.custom-scrollbar__thumb');
    // Изменено: скроллбар берет ID цели из data-scroll-target и ищет блок с таким data-scroll-id
    this.target = document.querySelector(`[data-scroll-id="${el.dataset.scrollTop ?? el.dataset.scrollTarget}"]`);

    if (!this.target || !this.thumb) return;

    this._dragging    = false;
    this._startX      = 0;
    this._startScroll = 0;

    this._onScroll     = this._syncThumb.bind(this);
    this._onDragStart  = this._dragStart.bind(this);
    this._onDragMove   = this._dragMove.bind(this);
    this._onDragEnd    = this._dragEnd.bind(this);
    this._onTrackClick = this._trackClick.bind(this);

    this._bind();
    this._observe();
    this._update();
  }

  _isScrollable() {
    return this.target.scrollWidth > this.target.clientWidth;
  }

  _update() {
    const ok = this._isScrollable();
    this.bar.classList.toggle('is-hidden', !ok);
    if (ok) this._syncThumb();
  }

  _syncThumb() {
    const { scrollWidth, clientWidth, scrollLeft } = this.target;
    this.thumb.style.width = `${(clientWidth / scrollWidth) * 100}%`;
    this.thumb.style.left  = `${(scrollLeft  / scrollWidth) * 100}%`;
  }

  _dragStart(e) {
    e.preventDefault();
    this._dragging    = true;
    this._startX      = e.touches ? e.touches[0].clientX : e.clientX;
    this._startScroll = this.target.scrollLeft;
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove',  this._onDragMove);
    document.addEventListener('mouseup',    this._onDragEnd);
    document.addEventListener('touchmove',  this._onDragMove, { passive: false });
    document.addEventListener('touchend',   this._onDragEnd);
  }

  _dragMove(e) {
    if (!this._dragging) return;
    if (e.cancelable) e.preventDefault();
    const x  = e.touches ? e.touches[0].clientX : e.clientX;
    const dx = x - this._startX;
    this.target.scrollLeft = this._startScroll + dx * (this.target.scrollWidth / this.bar.clientWidth);
  }

  _dragEnd() {
    this._dragging = false;
    document.body.style.userSelect = '';
    document.removeEventListener('mousemove', this._onDragMove);
    document.removeEventListener('mouseup',   this._onDragEnd);
    document.removeEventListener('touchmove', this._onDragMove);
    document.removeEventListener('touchend',  this._onDragEnd);
  }

  _trackClick(e) {
    if (e.target.closest('.custom-scrollbar__thumb')) return;
    const { left, width } = this.bar.getBoundingClientRect();
    const pct = (e.clientX - left) / width;
    this.target.scrollLeft = pct * (this.target.scrollWidth - this.target.clientWidth);
  }

  _bind() {
    this.target.addEventListener('scroll', this._onScroll);
    this.thumb.addEventListener('mousedown',  this._onDragStart);
    this.thumb.addEventListener('touchstart', this._onDragStart, { passive: false });
    this.thumb.addEventListener('dragstart',  e => e.preventDefault());
    this.bar.addEventListener('click', this._onTrackClick);
  }

  _observe() {
    if (!window.ResizeObserver) return;
    this._ro = new ResizeObserver(() => this._update());
    this._ro.observe(this.target);
    this._ro.observe(this.bar);
  }

  destroy() {
    this.target.removeEventListener('scroll', this._onScroll);
    this.thumb.removeEventListener('mousedown',  this._onDragStart);
    this.thumb.removeEventListener('touchstart', this._onDragStart);
    this.bar.removeEventListener('click', this._onTrackClick);
    if (this._ro) this._ro.disconnect();
  }
}

document.querySelectorAll('.custom-scrollbar').forEach(el => new CustomScrollbar(el));

// dictionary.js
const sentinel = document.querySelector('.dictionary__sentinel');
const stickyEl = document.querySelector('.dictionary__letters');

if (sentinel && stickyEl) {
  const observer = new IntersectionObserver(([entry]) => {
    // entry.isIntersecting возвращает false, когда маячок
    // уезжает ВЫШЕ невидимой линии 150px.
    // Это значит, что наш блок доехал до этой линии и прилип.
    if (!entry.isIntersecting) {
      stickyEl.classList.add('is-stuck');
    } else {
      stickyEl.classList.remove('is-stuck');
    }
  }, {
    // Линия наблюдения опущена ровно на ваш top (150px)
    rootMargin: '-150px 0px 0px 0px',
    threshold: 0
  });

  observer.observe(sentinel);
}

document.addEventListener('DOMContentLoaded', () => {
  // Находим все элементы с классом dictionary__letter
  const letters = document.querySelectorAll('.dictionary__letter');

  // Перебираем их и вешаем клик на каждый
  letters.forEach(letter => {
    letter.addEventListener('click', function() {
      // Переключаем класс (добавляет, если нет, и удаляет, если есть)
      this.classList.toggle('is-active');
    });
  });
});

// entity-card.js
document.addEventListener('DOMContentLoaded', () => {
  // Функция генерации хэша из строки
  function getHashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
  }

  // Массив цветов из ТЗ
  const colors = [
    '#09924E', '#EF741C', '#2D82DC', '#1428E3', '#9B2BC7',
    '#B81581', '#16676B', '#0993A5', '#EE6DC3', '#4E9F15'
  ];

  const avatarSpans = document.querySelectorAll('.entity-card__avatar > span');

  avatarSpans.forEach((span, index) => {
    const card = span.closest('.entity-card');
    const nameElement = card ? card.querySelector('.entity-card__name') : null;
    const name = nameElement ? nameElement.textContent.trim() : span.textContent.trim();

    // ------------------------------------------------------------------------
    // ЛОГИКА ОПРЕДЕЛЕНИЯ ЦВЕТА:
    // ------------------------------------------------------------------------

    // ВАРИАНТ А (Для теста на одинаковых именах): Красит по очереди (зеленый, оранжевый...)
    const colorIndex = index % colors.length;

    // ВАРИАНТ Б (Для продакшена с реальными именами): Привязывает цвет к имени намертво
    // Раскомментируй строку ниже, когда будут разные имена, а вариант А удали:
    // const colorIndex = getHashCode(name) % colors.length;

    // ------------------------------------------------------------------------

    // Применяем цвет к фону спана
    span.style.backgroundColor = colors[colorIndex];
  });
});

// events-calendar.js
// --- ИНИЦИАЛИЗАЦИЯ СЛАЙДЕРА ИВЕНТОВ ---
const eventsSliderContainer = document.querySelector('.js-events-slider');

if (eventsSliderContainer) {
    const eventsSlider = new Swiper(eventsSliderContainer, {
        slidesPerView: "auto",
        freeMode: true,

        navigation: {
            nextEl: '.events-calendar__controls .swiper-button-next',
            prevEl: '.events-calendar__controls .swiper-button-prev',
        },

        // // Адаптив (mobile-first)
        // breakpoints: {
        //     // от 768px и выше (планшеты)
        //     768: {
        //         slidesPerView: 2,
        //         spaceBetween: 20,
        //     },
        //     // от 1024px и выше (десктоп)
        //     1024: {
        //         slidesPerView: 3,
        //         spaceBetween: 24,
        //     }
        // }
    });
}

// filter.js


const filterElement = document.querySelector('.js-filter');
let resizeTimer;


function setFilterClass() {
    if(filterElement) {
        if (window.innerWidth <= 992) {
            filterElement.classList.add('is-mobile-filter');
        } else {
            filterElement.classList.remove('is-mobile-filter');
        }
    }
}

setFilterClass();

window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        if (filterElement) {
            setFilterClass()
        }
    }, 50);
});


new ToggleComponent({
    triggerSelector: '.js-filter-call', // Кнопка, которая открывает
    closeSelector: '.js-filter-close', // Кнопка-крестик внутри
    targetSelector: '.js-filter',      // Сама подложка
    contentSelector: '.filter__in',     // Внутренний блок с контентом
    hash: 'filter'
});

// form.js
document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.form');
  if (!form) return;

  const starsContainer = form.querySelector('.form__stars');
  const submitBtn = form.querySelector('[type="submit"]') || form.querySelector('.site-button');

  // === 1. РЕЙТИНГ (ЗВЕЗДЫ) ===
  if (starsContainer) {
    starsContainer.addEventListener('click', function (event) {
      const clickedStar = event.target.closest('.form__star');
      if (!clickedStar) return;

      const stars = Array.from(this.querySelectorAll('.form__star'));
      const clickedIndex = stars.indexOf(clickedStar);

      stars.forEach((star, index) => {
        if (index <= clickedIndex) {
          star.classList.add('is-active');
        } else {
          star.classList.remove('is-active');
        }
      });

      // При выборе звезды сразу проверяем форму
      checkFormValidity();
    });
  }

  // === 2. УПРАВЛЕНИЕ RECAPTCHA И ТЕМОЙ ===
  let currentCaptchaTheme = document.body.classList.contains('is-dark-theme') ? 'dark' : 'light';

  // ДОБАВЛЕНО: переменная для хранения ID созданного виджета
  let captchaWidgetId = null;

  window.initCaptcha = function() {
    renderMyCaptcha(currentCaptchaTheme);
  };

  function renderMyCaptcha(theme) {
    const wrapper = document.getElementById('captcha-wrapper');
    if (!wrapper) return;

    wrapper.innerHTML = '<div id="captcha-element"></div>';

    // ИЗМЕНЕНО: сохраняем возвращаемый ID виджета в переменную
    captchaWidgetId = grecaptcha.render('captcha-element', {
      'sitekey': '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
      'theme': theme,
      'callback': function() {
        checkFormValidity();
      },
      'expired-callback': function() {
        checkFormValidity();
      }
    });

    checkFormValidity();
  }

  // Обработчик смены темы
  const themeChangerBtn = document.querySelector('.js-theme-changer');
  if (themeChangerBtn) {
    themeChangerBtn.addEventListener('click', () => {
      currentCaptchaTheme = document.body.classList.contains('is-dark-theme') ? 'dark' : 'light';

      if (typeof grecaptcha !== 'undefined' && typeof grecaptcha.render !== 'undefined') {
         renderMyCaptcha(currentCaptchaTheme);
      }
    });
  }

  // === 3. ВАЛИДАЦИЯ ФОРМЫ ===
  function checkFormValidity() {
    if (!submitBtn) return;

    // А) Проверяем все обязательные инпуты и textarea на заполненность
    const requiredFields = form.querySelectorAll('[required]');
    let areFieldsValid = true;

    requiredFields.forEach(field => {
      if (!field.value.trim()) {
        areFieldsValid = false;
      }
    });

    // Б) Проверяем, выбрана ли хотя бы одна звезда (если блок звезд есть на странице)
    let isRatingValid = true;
    if (starsContainer) {
      const activeStars = starsContainer.querySelectorAll('.form__star.is-active');
      isRatingValid = activeStars.length > 0;
    }

    // В) Проверяем капчу
    let isCaptchaValid = true;
    const captchaWrapper = document.getElementById('captcha-wrapper');

    if (captchaWrapper) {
      // ИЗМЕНЕНО: проверяем, что виджет не только загружен, но и отрендерен (captchaWidgetId !== null)
      if (typeof grecaptcha !== 'undefined' && captchaWidgetId !== null) {
        try {
          // Передаем конкретный ID виджета
          const recaptchaResponse = grecaptcha.getResponse(captchaWidgetId);
          isCaptchaValid = recaptchaResponse && recaptchaResponse.length > 0;
        } catch (error) {
          // На случай, если grecaptcha внутри себя выдаст ошибку
          isCaptchaValid = false;
        }
      } else {
        isCaptchaValid = false; // Если капча еще не загружена/не отрендерена - форма не валидна
      }
    }

    // Г) Управляем состоянием кнопки
    if (areFieldsValid && isRatingValid && isCaptchaValid) {
      submitBtn.removeAttribute('disabled');
    } else {
      submitBtn.setAttribute('disabled', 'disabled');
    }
  }

  // Слушаем ввод текста в поля
  form.addEventListener('input', checkFormValidity);
  form.addEventListener('change', checkFormValidity);

  // Первичная проверка при загрузке
  checkFormValidity();
});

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

// gallery.js
document.addEventListener('DOMContentLoaded', () => {
    // Проверяем, подключен ли плагин и есть ли на странице элементы галереи
    if (typeof GLightbox === 'function' && document.querySelector('.js-glightbox')) {
        const lightbox = GLightbox({
            selector: '.js-glightbox-item',
            loop: true,               // Зацикливать при листании
            touchNavigation: true,    // Включает свайпы на мобилках
            zoomable: true            // Разрешает зум картинок
        });

        // Как только галерея открывается — насильно возвращаем скролл
        lightbox.on('open', () => {

            document.documentElement.classList.remove('glightbox-open');
            document.body.classList.remove('glightbox-open');
            document.body.classList.remove('gscrollbar-fixer');

            ScrollLock.disable()
        });
        lightbox.on('close', () => {
            ScrollLock.enable()
        });
    }
});

// grid-switcher.js
document.addEventListener('DOMContentLoaded', () => {
  // Находим все кнопки переключения и ВСЕ списки на странице
  const switchers = document.querySelectorAll('.js-view-switcher');
  const listContainers = document.querySelectorAll('.js-list'); // Изменили на querySelectorAll

  // Если кнопок или списков на странице нет, прерываем выполнение
  if (!switchers.length || !listContainers.length) return;

  // Функция для применения нужного вида (список или плитка)
  const applyView = (viewType) => {

    // 1. Меняем класс у ВСЕХ найденных списков
    listContainers.forEach(listContainer => {
      if (viewType === 'list') {
        listContainer.classList.add('table-view');
      } else {
        listContainer.classList.remove('table-view');
      }
    });

    // 2. Обновляем активный класс (is-active) у кнопок-переключателей
    switchers.forEach(btn => {
      if (btn.dataset.view === viewType) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });
  };

  // --- ИНИЦИАЛИЗАЦИЯ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ ---
  const savedView = localStorage.getItem('contactsViewMode');
  if (savedView) {
    applyView(savedView); // Применяем сохраненный вид
  }

  // --- ОБРАБОТКА КЛИКОВ ---
  switchers.forEach(switcher => {
    switcher.addEventListener('click', (e) => {
      e.preventDefault(); // Отменяем стандартный переход по ссылке

      const viewType = switcher.dataset.view; // 'list' или 'tile'

      applyView(viewType); // Применяем вид ко всем спискам
      localStorage.setItem('contactsViewMode', viewType); // Сохраняем выбор
    });
  });
});

// hero-advertising.js
document.addEventListener('DOMContentLoaded', () => {
    const hero = document.querySelector('.hero-advertising');
    const scrollBtn = document.querySelector('.hero-advertising__scroll-down');
    const headerContent = document.querySelector('.header__content');

    if (!hero || !scrollBtn) return;

    scrollBtn.addEventListener('click', (e) => {
        e.preventDefault();

        const headerHeight = headerContent ? headerContent.offsetHeight + 1 : 0;
        const targetPosition = hero.getBoundingClientRect().bottom + window.scrollY - headerHeight;

        window.scrollTo({
            top: targetPosition,
            behavior: 'smooth'
        });
    });
});


// document.addEventListener('DOMContentLoaded', () => {
//   const hero = document.querySelector('.hero-advertising');
//   const elements = document.querySelectorAll('.hero-advertising__title, .hero-advertising__text');

//   elements.forEach((el) => {
//     const nodes = Array.from(el.childNodes);
//     el.innerHTML = '';

//     let charIndex = 0;

//     nodes.forEach((node) => {
//       if (node.nodeType === Node.TEXT_NODE) {
//         const cleanText = node.textContent.replace(/\s+/g, ' ');

//         for (const char of cleanText) {
//           if (char === ' ') {
//             el.appendChild(document.createTextNode(' '));
//           } else {
//             const outerSpan = document.createElement('span');
//             const innerSpan = document.createElement('span');

//             innerSpan.textContent = char;
//             innerSpan.style.transitionDelay = `${charIndex * 30}ms`;

//             outerSpan.appendChild(innerSpan);
//             el.appendChild(outerSpan);

//             charIndex++;
//           }
//         }
//       } else {
//         el.appendChild(node.cloneNode(true));
//       }
//     });
//   });

//   // Запускаем анимацию после отрисовки DOM, чтобы сработал CSS transition
//   if (hero) {
//     requestAnimationFrame(() => {
//       requestAnimationFrame(() => {
//         hero.classList.add('is-animate');
//       });
//     });
//   }
// });





// hero.js
document.addEventListener('DOMContentLoaded', () => {
    const heroSliderElement = document.querySelector('.js-hero-slider');

    if (heroSliderElement) {
        const heroSlider = new Swiper(heroSliderElement, { // Передаем сам элемент вместо строки-селектора
            loop: true,
            effect: 'fade',
            spaceBetween: 0,
            slidesPerView: 1,

            pagination: {
                el: '.swiper-pagination',
                clickable: true,
            },

            navigation: {
                nextEl: '.swiper-button-next',
                prevEl: '.swiper-button-prev',
            },
        });
    }
});


const LABELS = ["Окт '25", "Нояб '25", "Дек '25", "Янв '26", "Фев '26", "Март '26", "Апр '26"];
const MONTH_FULL = {
  "Окт '25": "Октябрь 2025", "Нояб '25": "Ноябрь 2025", "Дек '25": "Декабрь 2025",
  "Янв '26": "Январь 2026",  "Фев '26": "Февраль 2026", "Март '26": "Март 2026",
  "Апр '26": "Апрель 2026",
};

const fmtNum = n => n.toLocaleString("ru-RU");

let currentCharts = [];

function initCharts() {
  currentCharts.forEach(chart => chart.destroy());
  currentCharts = [];
  document.querySelectorAll(".chart-tooltip").forEach(el => el.remove());

  const rootStyles = getComputedStyle(document.body);

  const getVar = (name, fallback) => {
    const val = rootStyles.getPropertyValue(name).trim();
    return val !== "" ? val : fallback;
  };

  // Цвета
  const TEAL       = getVar('--chart-teal', '#2C8C90');
  const GREEN      = getVar('--chart-green', '#2C8C90');
  const CYAN       = getVar('--chart-cyan', '#4D95EF');
  const PURPLE     = getVar('--chart-purple', '#9E56E2');
  const SPARK_TEAL = getVar('--chart-spark', '#4BBFB0');

  const BG_COLOR   = getVar('--chart-bg', '#ffffff');
  const BORDERS    = getVar('--chart-borders', '#CBD1D9');
  const GRID_COLOR = getVar('--chart-grid', '#E8E8EA');

  const TEXT_MAIN  = getVar('--chart-text-main', '#484A4E');
  const TEXT_DARK  = getVar('--chart-text-dark', '#1a1a1a');
  const TEXT_MUTED = getVar('--chart-text-muted', '#555555');
  const TEXT_LEGEND= getVar('--chart-text-legend', '#333333');

  const TOOLTIP_SHADOW = getVar('--chart-tooltip-shadow', 'rgba(0, 0, 0, 0.08)');

  const GRAD_TEAL_START  = getVar('--chart-grad-teal-start', 'rgba(75, 191, 176, 0.22)');
  const GRAD_TEAL_END    = getVar('--chart-grad-teal-end', 'rgba(75, 191, 176, 0.01)');
  const GRAD_SPARK_START = getVar('--chart-grad-spark-start', 'rgba(75, 191, 176, 0.3)');

  // Размеры и шрифты из CSS
  const FONT_SIZE_BASE   = parseInt(getVar('--chart-font-size-base', '12'));
  const FONT_SIZE_TOOLTIP= getVar('--chart-font-size-tooltip', '14px');
  const FONT_SIZE_LEGEND = parseInt(getVar('--chart-font-size-legend', '14'));

  const TOOLTIP_PAD_Y    = getVar('--chart-tooltip-padding-y', '12px');
  const TOOLTIP_PAD_X    = getVar('--chart-tooltip-padding-x', '16px');
  const TOOLTIP_RADIUS   = getVar('--chart-tooltip-border-radius', '0px');

  const DOT_SIZE         = getVar('--chart-dot-size', '8px');
  const DOT_MARGIN       = getVar('--chart-dot-margin', '6px');

  const LEGEND_BOX_W     = parseInt(getVar('--chart-legend-box-width', '22'));
  const LEGEND_BOX_H     = parseInt(getVar('--chart-legend-box-height', '6'));
  const LEGEND_PADDING   = parseInt(getVar('--chart-legend-padding', '20'));

  const POINT_RADIUS       = parseInt(getVar('--chart-point-radius', '4'));
  const POINT_HOVER_RADIUS = parseInt(getVar('--chart-point-hover-radius', '8'));
  const POINT_BORDER_W     = parseFloat(getVar('--chart-point-border-width', '2'));

  // Плагины
  const rightBorderPlugin = {
    id: "rightBorder",
    afterDraw(chart) {
      const { ctx, chartArea: { top, right, bottom } } = chart;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(right, top);
      ctx.lineTo(right, bottom);
      ctx.strokeStyle = BORDERS;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    },
  };

  const verticalHoverLinePlugin = {
    id: "verticalHoverLine",
    afterDraw(chart) {
      const activeElements = chart.tooltip?._active;
      if (activeElements && activeElements.length) {
        const { ctx, chartArea: { bottom } } = chart;
        const x = activeElements[0].element.x;
        const y = activeElements[0].element.y;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, bottom);
        ctx.lineWidth = 1;
        ctx.strokeStyle = BORDERS;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  const commonScales = {
    x: {
      grid: {
        display: true, drawOnChartArea: false, drawTicks: true,
        tickLength: 6, color: BORDERS, tickColor: BORDERS,
      },
      border: { display: true, color: BORDERS },
      ticks: { color: TEXT_MAIN, font: { size: FONT_SIZE_BASE }, padding: 6 },
    },
    y: {
      min: 0, max: 300000,
      grid: {
        display: true, drawOnChartArea: true, drawTicks: true,
        tickLength: 6, color: GRID_COLOR, tickColor: BORDERS,
      },
      border: { display: true, color: BORDERS },
      ticks: {
        stepSize: 50000,
        callback: v => v === 0 ? "0" : v / 1000 + "K",
        color: TEXT_MAIN, font: { size: FONT_SIZE_BASE }, padding: 8,
      },
    },
  };

  function buildTooltip(chart, tooltip, renderFn) {
    let el = chart.canvas.parentNode.querySelector(".chart-tooltip");

    if (!el) {
      el = document.createElement("div");
      el.className = "chart-tooltip";
      Object.assign(el.style, {
        position: "absolute", pointerEvents: "none", transition: "all .15s ease",
        background: BG_COLOR,
        borderRadius: TOOLTIP_RADIUS,
        padding: `${TOOLTIP_PAD_Y} ${TOOLTIP_PAD_X}`,
        boxShadow: `0 4px 15px ${TOOLTIP_SHADOW}`,
        fontSize: FONT_SIZE_TOOLTIP,
        color: TEXT_MUTED,
        whiteSpace: "nowrap",
        zIndex: "10",
      });

      const caret = document.createElement("div");

      Object.assign(caret.style, {
        position: "absolute", bottom: "-6px", left: "50%", transform: "translateX(-50%)",
        borderWidth: "6px 6px 0", borderStyle: "solid",
        borderColor: `${BG_COLOR} transparent transparent transparent`,
        width: "0", height: "0",
      });
      el.appendChild(caret);

      const content = document.createElement("div");
      content.className = "chart-tooltip-content";
      el.appendChild(content);

      chart.canvas.parentNode.appendChild(el);
    }

    if (tooltip.opacity === 0) { el.style.opacity = 0; return; }

    const content = el.querySelector(".chart-tooltip-content");
    content.innerHTML = renderFn(tooltip);
    el.style.opacity = 1;

    const { offsetLeft, offsetTop } = chart.canvas;
    const x = offsetLeft + tooltip.caretX - el.offsetWidth / 2;

    // ИСПРАВЛЕНИЕ ПОЗИЦИОНИРОВАНИЯ ПО ВЕРТИКАЛИ:
    // Берем самую верхнюю точку среди всех активных линий (tooltip.y)
    // и поднимаем тултип еще выше на его полную высоту + отступ (например, 16px).
    const topY = tooltip.y !== undefined ? tooltip.y : tooltip.caretY;
    const y = offsetTop + topY - el.offsetHeight - 5;

    el.style.left = x + "px";
    el.style.top  = y + "px";
  }

  const dot = color =>
    `<span style="display:inline-block;width:${DOT_SIZE};height:${DOT_SIZE};border-radius:50%;background:${color};margin-right:${DOT_MARGIN};flex-shrink:0"></span>`;

  // 1. CHART 1
  document.querySelectorAll(".js-chart").forEach(wrap => {
    let canvas = wrap.querySelector("canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      wrap.style.position = "relative";
      wrap.appendChild(canvas);
    }

    const chartInstance = new Chart(canvas, {
      type: "line",
      plugins: [rightBorderPlugin, verticalHoverLinePlugin],
      data: {
        labels: LABELS,
        datasets: [{
          data: [148000, 172000, 215000, 220345, 175000, 158000, 148000],
          borderColor: TEAL,
          borderWidth: 2.5,

          // <-- Вот здесь применяем переменные:
          pointRadius: POINT_RADIUS,
          pointHoverRadius: POINT_HOVER_RADIUS,
          pointHoverBackgroundColor: TEAL,
          pointHoverBorderColor: BG_COLOR,
          pointHoverBorderWidth: POINT_BORDER_W,

        fill: true,
          backgroundColor: ctx => {
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, wrap.offsetHeight);
            g.addColorStop(0, GRAD_TEAL_START);
            g.addColorStop(1, GRAD_TEAL_END);
            return g;
          },
          tension: 0,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: false,
            external: ({ chart, tooltip }) => buildTooltip(chart, tooltip, tt => {
              const label = tt.dataPoints[0].label;
              const val   = tt.dataPoints[0].raw;
              return `
                <div style="font-weight:700;color:${TEXT_DARK};">${MONTH_FULL[label]}</div>
                <div style="display:flex;align-items:center; font-weight: 300; margin-bottom: 0px;">
                  ${dot(TEAL)}
                  <span>Трафик <strong style="color:${TEAL}">${fmtNum(val)}</strong> визитов</span>
                </div>`;
            }),
          },
        },
        scales: commonScales,
        interaction: { mode: "index", intersect: false },
      },
    });
    currentCharts.push(chartInstance);
  });

  // 2. CHART 2 (Multi)
  document.querySelectorAll(".js-chart-multi").forEach(wrap => {
    let canvas = wrap.querySelector("canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      wrap.style.position = "relative";
      wrap.appendChild(canvas);
    }

    const chartInstance = new Chart(canvas, {
      type: "line",
      plugins: [rightBorderPlugin, verticalHoverLinePlugin],
      data: {
        labels: LABELS,
        datasets: [
          {
            label: "Брендовый трафик", data: [82000, 100000, 148000, 155000, 172000, 198000, 240000],
            borderColor: GREEN, backgroundColor: GREEN,
            borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 8,
            pointHoverBackgroundColor: GREEN, pointHoverBorderColor: BG_COLOR, pointHoverBorderWidth: 2.5,
            fill: false, tension: 0,
          },
          {
            label: "Небрендовый трафик", data: [55000, 70000, 108000, 152000, 178000, 205000, 238000],
            borderColor: CYAN, backgroundColor: CYAN,
            borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 8,
            pointHoverBackgroundColor: CYAN, pointHoverBorderColor: BG_COLOR, pointHoverBorderWidth: 2.5,
            fill: false, tension: 0,
          },
          {
            label: "Партнёрский трафик", data: [30000, 40000, 65000, 95000, 148000, 198000, 252000],
            borderColor: PURPLE, backgroundColor: PURPLE,
            borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 8,
            pointHoverBackgroundColor: PURPLE, pointHoverBorderColor: BG_COLOR, pointHoverBorderWidth: 2.5,
            fill: false, tension: 0,
          },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true, position: "bottom", align: "start",
            labels: {
              boxWidth: LEGEND_BOX_W, boxHeight: LEGEND_BOX_H, padding: LEGEND_PADDING,
              color: TEXT_LEGEND, font: { size: FONT_SIZE_LEGEND },
              useBorderRadius: true, borderRadius: 0,
            },
          },
          tooltip: {
            enabled: false,
            external: ({ chart, tooltip }) => buildTooltip(chart, tooltip, tt => {
              const label = tt.dataPoints[0].label;
              const rows = tt.dataPoints.map(p => {
                const name = p.dataset.label;
                const color = p.dataset.borderColor;
                return `<div style="display:flex;align-items:center;font-weight: 300;">
                  ${dot(color)}
                  <span>${name} <strong style="color:${color}">${fmtNum(p.raw)}</strong> визитов</span>
                </div>`;
              }).join("");
              return `<div style="font-weight:700;color:${TEXT_DARK};">${MONTH_FULL[label]}</div>${rows}`;
            }),
          },
        },
        scales: commonScales,
        interaction: { mode: "index", intersect: false },
      },
    });
    currentCharts.push(chartInstance);
  });

  // 3. SPARKLINE
  document.querySelectorAll('.js-sparkline').forEach(container => {
    let canvas = container.querySelector("canvas");
    if (!canvas) {
      canvas = document.createElement('canvas');
      container.style.position = 'relative';
      container.appendChild(canvas);
    }

    const dataString = container.getAttribute('data-points') || "0";
    const dataValues = dataString.split(',').map(Number);
    const labels = dataValues.map((_, i) => i);

    const chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: dataValues,
          borderColor: SPARK_TEAL, borderWidth: 1.5,
          pointRadius: 0, pointHoverRadius: 0, fill: true,
          backgroundColor: ctx => {
            const chart = ctx.chart;
            const { ctx: chartCtx, chartArea } = chart;
            if (!chartArea) return null;

            const g = chartCtx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            g.addColorStop(0, GRAD_SPARK_START);
            g.addColorStop(1, GRAD_TEAL_END);
            return g;
          },
          tension: 0
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, layout: { padding: 0 },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: {
            display: false,
            min: Math.min(...dataValues) * 0.9,
            max: Math.max(...dataValues) * 1.1
          }
        },
        animation: false
      }
    });
    currentCharts.push(chartInstance);
  });
}

window.addEventListener('load', () => {
  initCharts();
});

// last-videos.js
document.addEventListener('DOMContentLoaded', () => {

    const videoSections = document.querySelectorAll('.last-videos');

    videoSections.forEach((section) => {

        const sliderEl = section.querySelector('.js-videos-slider');
        const nextEl = section.querySelector('.swiper-button-next');
        const prevEl = section.querySelector('.swiper-button-prev');

        if (sliderEl) {
            new Swiper(sliderEl, {
                slidesPerView: 'auto',
                freeMode: true,
                grabCursor: true,
                watchSlidesProgress: true,

                navigation: {
                    nextEl: nextEl,
                    prevEl: prevEl,
                },

                // breakpoints: {

                //     576: {
                //         slidesPerView: 2,
                //         spaceBetween: 0,
                //     },

                //     768: {
                //         slidesPerView: 2,
                //         spaceBetween: 0,
                //     },

                //     1024: {
                //         slidesPerView: 3,
                //         spaceBetween: 0,
                //     }
                // }
            });
        }
    });
});

// masonry-grid.js
window.desktopBreakpoint = 991;

window.initMasonry = function(gridSelector, itemSelector) {
    const grids = document.querySelectorAll(gridSelector);
    const isMobile = window.innerWidth <= window.desktopBreakpoint;

    grids.forEach(grid => {
        const hasMobileScroll = grid.closest('[data-mobile-column="true"]');

        if (hasMobileScroll && isMobile) {
            destroyDesktopMasonry(grid, itemSelector);

            if (!grid.querySelector('.masonry-column')) {
                buildMobileMasonry(grid, itemSelector);
            }
        } else {
            if (grid.querySelector('.masonry-column')) {
                destroyMobileMasonry(grid, itemSelector);
            }

            buildDesktopMasonry(grid, itemSelector);
        }
    });
};

function buildMobileMasonry(grid, itemSelector) {
    const items = Array.from(grid.querySelectorAll(itemSelector))
        .filter(item => window.getComputedStyle(item).display !== 'none');

    if (items.length === 0) return;

    const columnsCount = 2;
    const itemsPerColumn = 2;
    const chunkSize = columnsCount * itemsPerColumn;

    const fragment = document.createDocumentFragment();

    for (let chunkStart = 0; chunkStart < items.length; chunkStart += chunkSize) {
        const chunk = items.slice(chunkStart, chunkStart + chunkSize);
        const columns = [];
        for (let c = 0; c < columnsCount; c++) {
            const col = document.createElement('div');
            col.className = 'masonry-column';
            columns.push(col);
        }

        chunk.forEach((item, index) => {
            const columnIndex = Math.floor(index / itemsPerColumn);
            columns[columnIndex].appendChild(item);
        });
        columns.forEach(col => {
            if (col.childElementCount > 0) fragment.appendChild(col);
        });
    }

    grid.appendChild(fragment);
}

function destroyMobileMasonry(grid, itemSelector) {
    const columns = grid.querySelectorAll('.masonry-column');
    columns.forEach(col => {
        const items = col.querySelectorAll(itemSelector);
        items.forEach(item => grid.appendChild(item));
        col.remove();
    });
}

function destroyDesktopMasonry(grid, itemSelector) {
    const items = grid.querySelectorAll(itemSelector);
    items.forEach(item => {
        item.style.marginTop = '';
        item.style.order = '';
    });
}

function buildDesktopMasonry(grid, itemSelector) {
    const allItems = grid.querySelectorAll(itemSelector);
    if (allItems.length === 0) return;

    allItems.forEach(item => {
        item.style.marginTop = '';
        item.style.order = '';
    });

    let visibleItems = Array.from(allItems).filter(item => {
        return window.getComputedStyle(item).display !== 'none';
    });

    if (visibleItems.length === 0) return;

    const gridStyles = window.getComputedStyle(grid);
    const columnsStr = gridStyles.getPropertyValue('grid-template-columns').trim();
    const columnsCount = columnsStr === 'none' ? 1 : columnsStr.split(/\s+/).length;
    const rowGap = parseInt(gridStyles.rowGap) || 0;

    if (grid.dataset.order === 'true' && columnsCount > 1) {
        const colHeights = new Array(columnsCount).fill(0);
        const orderedElements = [];

        const itemsData = visibleItems.map(item => ({
            el: item,
            height: item.getBoundingClientRect().height
        }));

        for (let i = 0; i < itemsData.length; i += columnsCount) {
            const rowItems = itemsData.slice(i, i + columnsCount);
            const rowVisualSequence = [];

            if (i === 0) {
                rowItems.forEach((item, j) => {
                    rowVisualSequence[j] = item;
                    colHeights[j] += item.height + rowGap;
                });
            } else {
                rowItems.sort((a, b) => b.height - a.height);
                const sortedCols = colHeights
                    .map((h, index) => ({ h, index }))
                    .sort((a, b) => a.h - b.h);

                rowItems.forEach((item, j) => {
                    const targetColIndex = sortedCols[j].index;
                    rowVisualSequence[targetColIndex] = item;
                    colHeights[targetColIndex] += item.height + rowGap;
                });
            }

            rowVisualSequence.forEach(item => {
                if (item) orderedElements.push(item);
            });
        }

        orderedElements.forEach((itemData, index) => {
            itemData.el.style.order = index;
        });

        visibleItems = orderedElements.map(itemData => itemData.el);
    }

    grid.getBoundingClientRect();

    visibleItems.forEach((item, index) => {
        if (index < columnsCount) {
            item.style.marginTop = '0px';
            return;
        }

        const itemAbove = visibleItems[index - columnsCount];
        const rectAbove = itemAbove.getBoundingClientRect();
        const rectCurrent = item.getBoundingClientRect();

        const distance = rectCurrent.top - rectAbove.bottom;
        const marginValue = -(distance - rowGap);

        if (marginValue < 0) {
            item.style.marginTop = `${marginValue}px`;
        }
    });
}

setTimeout(() => {
    window.initMasonry('.js-mansory-grid', '.js-mansory-item');
}, 100);

let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        window.initMasonry('.js-mansory-grid', '.js-mansory-item');
    }, 100);
});


document.addEventListener('DOMContentLoaded', () => {
  // Находим все карточки с классом js-mansory-item
  const gridItems = document.querySelectorAll('.js-mansory-item');

  gridItems.forEach(item => {
    // Внутри каждой карточки находим тег <video>
    const video = item.querySelector('video');

    // Если видео в блоке нет, пропускаем его
    if (!video) return;

    // При наведении мыши на карточку — запускаем видео
    item.addEventListener('mouseenter', () => {
      video.play().catch(error => {
        // Ловим возможные блокировки браузера
        console.log("Автовоспроизведение заблокировано:", error);
      });
    });

    // Когда мышь уходит с карточки — ставим на паузу
    item.addEventListener('mouseleave', () => {
      video.pause();
    });
  });
});

// mobile-menu.js
new SlideAccordion('.mobile-menu .has-sublevel > a', {
  itemSelector: '.mobile-menu .has-sublevel',
  bodySelector: '.mobile-menu .has-sublevel > ul',
  duration:     350,
  activeClass:  'is-active',
  openedClass:  'is-opened',
  closedClass:  'is-closed'
});

new ToggleComponent({
    triggerSelector: '.js-burger', // Кнопка, которая открывает
    closeSelector: '.js-menu-close', // Кнопка-крестик внутри
    targetSelector: '.js-menu',      // Сама подложка
    contentSelector: '.menu__in',     // Внутренний блок с контентом
    hash: 'menu'
});


// page-slider.js
const pageSliders = document.querySelectorAll('.js-page-slider');

pageSliders.forEach(sliderContainer => {
    const sliderParent = sliderContainer.parentElement;
    const thumbsContainer = sliderParent.querySelector('.js-page-slider-thumbs');
    // Находим элемент счетчика внутри контейнера слайдера
    const counterEl = sliderContainer.querySelector('.page-slider__counter span');

    const mainSlidesCount = sliderContainer.querySelectorAll('.swiper-slide').length;
    let swiperThumbs = null;

    if (thumbsContainer) {
        const thumbSlides = thumbsContainer.querySelectorAll('.swiper-slide');

        if (thumbSlides.length > mainSlidesCount) {
            thumbSlides.forEach((slide, index) => {
                if (index >= mainSlidesCount) {
                    slide.remove();
                }
            });
        }

        if (mainSlidesCount > 0) {
            swiperThumbs = new Swiper(thumbsContainer, {
                slidesPerView: 'auto',
                freeMode: true,
                watchSlidesProgress: true,
                slideToClickedSlide: true,
                centeredSlides: true,
                centeredSlidesBounds: true,
                normalizeSlideIndex: true,
                observer: true,
                observeParents: true,
                observeSlideChildren: true
            });
        }
    }

    const forceResetGrid = () => {
        requestAnimationFrame(() => {
            if (mainSwiper && mainSwiper.initialized) {
                mainSwiper.update();
            }
            if (swiperThumbs && !swiperThumbs.destroyed) {
                swiperThumbs.update();
                swiperThumbs.slideTo(mainSwiper ? mainSwiper.activeIndex : 0, 0, false);
            }
        });
    };

    // Функция обновления текста счетчика
    const updateCounter = (swiper) => {
        if (counterEl) {
            // К активному индексу прибавляем 1, так как отсчет идет от 0
            const current = swiper.activeIndex + 1;
            // Общее количество слайдов берем из массива realSlides или slides
            const total = swiper.slides.length;
            counterEl.textContent = `${current}/${total}`;
        }
    };

    const swiperConfig = {
        effect: 'fade',
        fadeEffect: { crossFade: true },
        slidesPerView: 1,
        watchSlidesProgress: true,
        loop: false,
        navigation: {
            nextEl: sliderContainer.querySelector('.swiper-button-next') || sliderParent.querySelector('.swiper-button-next'),
            prevEl: sliderContainer.querySelector('.swiper-button-prev') || sliderParent.querySelector('.swiper-button-prev'),
        },
        observer: true,
        observeParents: true,

        on: {
            init: function () {
                // Обновляем счетчик при старте
                updateCounter(this);
                setTimeout(forceResetGrid, 60);
            },
            slideChange: function () {
                // Обновляем счетчик при переключении
                updateCounter(this);
                if (swiperThumbs && !swiperThumbs.destroyed) {
                    swiperThumbs.slideTo(this.activeIndex);
                }
            },
            resize: function () {
                forceResetGrid();
            }
        }
    };

    if (swiperThumbs) {
        swiperConfig.thumbs = { swiper: swiperThumbs };
    } else {
        const paginationEl = sliderParent.querySelector('.swiper-pagination');
        if (paginationEl) {
            swiperConfig.pagination = { el: paginationEl, clickable: true };
        }
    }

    const mainSwiper = new Swiper(sliderContainer, swiperConfig);

    if (window.ResizeObserver) {
        const bodyObserver = new ResizeObserver(() => {
            forceResetGrid();
        });
        bodyObserver.observe(document.body);

        if (thumbsContainer) {
            bodyObserver.observe(thumbsContainer);
        }
    }

    window.addEventListener('load', () => {
        forceResetGrid();
        setTimeout(forceResetGrid, 200);
    });
});

// recommended-materials.js
document.addEventListener('DOMContentLoaded', () => {
  const sliderContainers = document.querySelectorAll('.js-news-slider');
  if (!sliderContainers.length) return;

  const breakpoint = window.matchMedia('(min-width: 992px)');

  // Вспомогательная функция для переключения класса
  function toggleNavLock(swiper, container) {
    const nav = container.querySelector('.swiper-nav');
    if (!nav) return;

    if (swiper.isLocked) {
      nav.classList.add('is-locked');
    } else {
      nav.classList.remove('is-locked');
    }
  }

  function initOrDestroySwipers() {
    sliderContainers.forEach(container => {
      const nextBtn = container.querySelector('.swiper-button-next');
      const prevBtn = container.querySelector('.swiper-button-prev');

      if (breakpoint.matches) {
        if (!container.swiperInstance) {
          container.swiperInstance = new Swiper(container, {
            slidesPerView: 'auto',
            navigation: {
              nextEl: nextBtn,
              prevEl: prevBtn,
            },
            on: {
              init: function () {
                toggleNavLock(this, container);
                if (typeof updateTextClamp === 'function') updateTextClamp();
              },
              lock: function () {
                toggleNavLock(this, container);
              },
              unlock: function () {
                toggleNavLock(this, container);
              },
              resize: function () {
                toggleNavLock(this, container);
                if (typeof updateTextClamp === 'function') updateTextClamp();
              }
            }
          });
        }
      } else {
        if (container.swiperInstance) {
          // Снимаем класс при уничтожении слайдера на мобилках
          const nav = container.querySelector('.swiper-nav');
          if (nav) nav.classList.remove('is-locked');

          container.swiperInstance.destroy(true, true);
          container.swiperInstance = null;
        }
      }
    });

    if (typeof updateTextClamp === 'function') {
      updateTextClamp();
    }
  }

  breakpoint.addEventListener('change', initOrDestroySwipers);
  initOrDestroySwipers();
});

// reviews.js
document.addEventListener('DOMContentLoaded', () => {
  // Ищем контейнер
  const starsContainer = document.querySelector('.form__stars');

  // Если элемента нет на этой странице, просто прерываем работу (ошибки не будет)
  if (!starsContainer) return;

  starsContainer.addEventListener('click', function (event) {
    // Находим ближайший контейнер звезды, по которому кликнули
    const clickedStar = event.target.closest('.form__star');

    // Если клик был не по звезде, ничего не делаем
    if (!clickedStar) return;

    // Получаем массив всех звезд внутри этого контейнера
    const stars = Array.from(this.querySelectorAll('.form__star'));
    // Находим индекс кликнутой звезды
    const clickedIndex = stars.indexOf(clickedStar);

    // Перебираем все звезды и добавляем/удаляем класс
    stars.forEach((star, index) => {
      if (index <= clickedIndex) {
        star.classList.add('is-active'); // Добавляем кликнутой и предыдущим
      } else {
        star.classList.remove('is-active'); // Удаляем у последующих
      }
    });
  });
});

// search-form.js
document.querySelectorAll('.search-form').forEach(form => {
  const input = form.querySelector('input[type="search"], input[type="text"]');
  const resetBtn = form.querySelector('.js-search-reset');

  if (!input || !resetBtn) return;

  // Функция показа/скрытия крестика
  const toggleResetBtn = () => {
    resetBtn.style.display = input.value.trim().length > 0 ? '' : 'none';
  };

  // Проверяем сразу при загрузке (так как value может быть задано в HTML)
  toggleResetBtn();

  // Следим за вводом текста
  input.addEventListener('input', toggleResetBtn);

  // Очищаем поле по клику на крестик
  resetBtn.addEventListener('click', () => {
    input.value = '';
    input.focus();
    toggleResetBtn();

    // Генерируем событие input, если другой скрипт слушает изменение поля для фильтрации
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
});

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

// show-more.js
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.js-more-btn');
  if (!btn) return;

  const parent = btn.closest('.js-has-hidden');
  const isVisible = parent.classList.toggle('is-hiddens-visibled');

  if (!btn.dataset.showText) btn.dataset.showText = btn.childNodes[0].textContent.trim();
  btn.childNodes[0].textContent = `${isVisible ? btn.dataset.hideText : btn.dataset.showText} `;
});

// simple-news.js
function updateTextClamp() {
  const newsItems = document.querySelectorAll('.simple-news');

  // Допустим, в дизайне под заголовок + текст всегда есть место на 7 строк
  const TOTAL_LINES = 7;

  newsItems.forEach(item => {
    const title = item.querySelector('.js-title');
    const text = item.querySelector('.js-description');

    if (!title || !text) return;

    // 1. Получаем высоту одной строки заголовка
    const titleStyle = window.getComputedStyle(title);
    let titleLineHeight = parseFloat(titleStyle.lineHeight);

    // Если line-height задан как 'normal', берем примерное значение из font-size
    if (isNaN(titleLineHeight)) {
      titleLineHeight = parseFloat(titleStyle.fontSize) * 1.4;
    }

    // 2. Считаем, сколько строк РЕАЛЬНО занял заголовок (округляем для точности)
    let titleLines = Math.round(title.offsetHeight / titleLineHeight);

    // Подстраховка: заголовок не может быть больше 5 строк и меньше 1
    titleLines = Math.max(1, Math.min(5, titleLines));

    // 3. Высчитываем строки для текста (Всего строк минус строки заголовка)
    let descLines = TOTAL_LINES - titleLines;

    // 4. Применяем ваши условия: текст строго от 2 до 6 строк
    descLines = Math.max(2, Math.min(6, descLines));

    if(descLines == 3) {
        descLines = 2
    }

    // 5. Передаем значение в CSS
    text.style.setProperty('--desc-lines', descLines);
  });
}

// Запускаем при загрузке
document.addEventListener('DOMContentLoaded', updateTextClamp);

// Запускаем при ресайзе экрана (если карточки резиновые и текст может перестраиваться)
window.addEventListener('resize', () => {
  requestAnimationFrame(updateTextClamp);
});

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

// site-video.js
;(() => {
  const links = document.querySelectorAll('.site-video__container');
  const total = links.length;
  if (!total) return;

  const withCustomPoster = document.querySelectorAll('.site-video__poster.has-custom-poster').length;

  // Если у всех блоков кастомный постер — API Ютуба вообще не нужен
  if (withCustomPoster === total) return;

  // 1. Загружаем API Ютуба
  document.head.append(Object.assign(document.createElement('script'), { src: "https://www.youtube.com/iframe_api" }));

  window.onYouTubeIframeAPIReady = () => {
    links.forEach(link => {
      const posterWrapper = link.querySelector('.site-video__poster');

      // Если постер кастомный — к API Ютуба не обращаемся вообще
      if (posterWrapper && posterWrapper.classList.contains('has-custom-poster')) return;

      const id = link.href.match(/(?:v=|youtu\.be\/)(.{11})/)?.[1];
      if (!id) return;

      // Вставляем постер именно в .site-video__poster
      if (posterWrapper) {
        posterWrapper.insertAdjacentHTML('afterbegin', `<img loading="lazy" src="https://img.youtube.com/vi/${id}/maxresdefault.jpg" width="856" height="480" alt="">`);
      }

      const tmp = document.createElement('div');
      Object.assign(tmp.style, { position: 'absolute', width: '0', height: '0', opacity: '0', pointerEvents: 'none' });
      link.after(tmp);

      new YT.Player(tmp, {
        videoId: id,
        playerVars: { origin: window.location.origin },
        events: {
          onReady: e => {
            const s = Math.floor(e.target.getDuration());
            const durEl = link.querySelector('.site-video__duration');
            if (s > 0 && durEl) {
              durEl.textContent = `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
            }
            e.target.destroy();
          }
        }
      });
    });
  };
})();


document.addEventListener('DOMContentLoaded', () => {
  const allVideos = document.querySelectorAll('.site-video video');

  document.querySelectorAll('.site-video').forEach(box => {
    const mainVideo = box.querySelector('video');
    const playIcon = box.querySelector('.play-icon');
    if (!mainVideo) return;

    if (playIcon) {
      playIcon.addEventListener('click', () => {
        if (!mainVideo.paused) return;
        mainVideo.play();
      });
    }

    mainVideo.addEventListener('play', () => {
      box.classList.add('is-playing');
      box.classList.remove('is-paused');
      allVideos.forEach(v => { if (v !== mainVideo) v.pause(); });
    });

    mainVideo.addEventListener('pause', () => {
      box.classList.remove('is-playing');
      box.classList.add('is-paused');
    });

    mainVideo.addEventListener('ended', () => {
      box.classList.remove('is-playing');
      box.classList.add('is-paused');
    });

    // Р“РµРЅРµСЂР°С†РёСЏ РїРѕСЃС‚РµСЂР° РґР»СЏ Р»РѕРєР°Р»СЊРЅРѕРіРѕ РІРёРґРµРѕ
    const videoSrc = mainVideo.querySelector('source')?.src || mainVideo.src;
    if (videoSrc && !mainVideo.poster) {
      const tmpVideo = document.createElement('video');
      tmpVideo.src = videoSrc;
      tmpVideo.currentTime = 5;
      tmpVideo.onseeked = () => {
        const canvas = document.createElement('canvas');
        canvas.width = tmpVideo.videoWidth;
        canvas.height = tmpVideo.videoHeight;
        canvas.getContext('2d').drawImage(tmpVideo, 0, 0);
        mainVideo.poster = canvas.toDataURL('image/jpeg');
        tmpVideo.remove();
      };
    }
  });
});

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

// tabs-titles.js
(() => {
    const TAB_SELECTOR = '[data-tab-target]';

    function getLCA(a, b) {
        const set = new Set();
        for (let n = a; n; n = n.parentElement) set.add(n);
        for (let n = b; n; n = n.parentElement) if (set.has(n)) return n;
        return document.body;
    }

    // Ищем панель от кнопки вверх: ближайший контейнер, в котором она есть
    function getPanel(tab) {
        const selector = `[data-tab-id="${CSS.escape(tab.getAttribute('data-tab-target'))}"]`;

        for (let n = tab.parentElement; n; n = n.parentElement) {
            const panel = n.querySelector(selector);
            if (panel) return panel;
        }

        return null;
    }

    document.addEventListener('click', (evt) => {
        const tab = evt.target.closest(TAB_SELECTOR);
        if (!tab) return;

        evt.preventDefault();

        const targetPanel = getPanel(tab);
        if (!targetPanel) return;

        // Scope = ближайший общий предок кнопки и её панели
        const scope = getLCA(tab, targetPanel);

        // Сиблинги — только кнопки внутри scope, чья панель тоже в этом scope
        const siblingTabs = [...scope.querySelectorAll(TAB_SELECTOR)].filter(t => {
            const p = getPanel(t);
            return p && getLCA(t, p) === scope;
        });

        siblingTabs.forEach(t => t.classList.remove('is-active'));
        tab.classList.add('is-active');

        siblingTabs
            .map(getPanel)
            .filter(Boolean)
            .forEach(panel => {
                panel.style.display = 'none';
                panel.style.opacity = '0';
            });

        targetPanel.style.display = 'block';
        targetPanel.style.transition = 'opacity 0.4s ease';
        targetPanel.style.opacity = '0';
        targetPanel.offsetHeight; // reflow
        window.initMasonry('.js-mansory-grid', '.js-mansory-item');
        targetPanel.style.opacity = '1';
    });
})();

// atricles-filter.js
document.addEventListener('DOMContentLoaded', () => {
  const filterButtons = document.querySelectorAll('[data-filter-target]');
  const gridItems = document.querySelectorAll('[data-filter-id]');

  // Находим кнопку "Все рубрики" (на некоторых страницах её может не быть, поэтому тут может быть null)
  const btnAllCategories = document.querySelector('[data-filter-target="all-categories"]');

  filterButtons.forEach(button => {
    button.addEventListener('click', (e) => {
      e.preventDefault();

      const targetFilter = button.getAttribute('data-filter-target').toLowerCase();

      // --- ЛОГИКА ПЕРЕКЛЮЧЕНИЯ КНОПОК ---
      if (targetFilter === 'all-categories') {
        // Если кликнули на "Все", сбрасываем все остальные кнопки
        filterButtons.forEach(btn => btn.classList.remove('is-active'));
        button.classList.add('is-active');
      } else {
        // Если кликнули на конкретную категорию, убираем активность со "Все" (если она есть)
        btnAllCategories?.classList.remove('is-active');

        // Переключаем активность текущей кнопки (вкл/выкл)
        button.classList.toggle('is-active');

        // Если в итоге не осталось ни одной активной кнопки, автоматически возвращаем активность кнопке "Все"
        const activeCategories = document.querySelectorAll('[data-filter-target].is-active');
        if (activeCategories.length === 0) {
          btnAllCategories?.classList.add('is-active');
        }
      }

      // --- ЛОГИКА ФИЛЬТРАЦИИ КАРТОЧЕК ---
      // Собираем массив из значений data-filter-target всех активных на данный момент кнопок
      const activeFilters = Array.from(document.querySelectorAll('[data-filter-target].is-active'))
                                 .map(btn => btn.getAttribute('data-filter-target').toLowerCase());

      gridItems.forEach(item => {
        const itemId = item.getAttribute('data-filter-id')?.toLowerCase();

        // Показываем элемент, если выбраны "Все рубрики" ИЛИ если id карточки совпадает с одной из активных кнопок
        if (activeFilters.includes('all-categories') || activeFilters.includes(itemId)) {
          item.style.display = ''; // Показываем
        } else {
          item.style.display = 'none'; // Скрываем
        }
      });

      // Обновляем Masonry сетку после изменения видимости элементов
      if (typeof window.initMasonry === 'function') {
        window.initMasonry('.js-mansory-grid', '.js-mansory-item');
      }
    });
  });
});

// tooltip.js
document.addEventListener('DOMContentLoaded', () => {
  // Родительские блоки, за чьи границы тултип не должен вылезать
  const boundarySelectors = ['.info'];

  // 1. Создаем один глобальный контейнер в body для показа тултипов (если его еще нет)
  let tooltipContainer = document.getElementById('global-tooltip-container');
  if (!tooltipContainer) {
    tooltipContainer = document.createElement('div');
    tooltipContainer.id = 'global-tooltip-container';
    Object.assign(tooltipContainer.style, {
      position: 'absolute',
      top: '0',
      left: '0',
      width: '100%',
      pointerEvents: 'none', // Клик сквозь пустую область контейнера
      zIndex: '9999'
    });
    document.body.appendChild(tooltipContainer);
  }

  const tooltips = document.querySelectorAll('.tooltip');
  let activeTooltip = null;

  tooltips.forEach(tooltip => {
    const content = tooltip.querySelector('.tooltip__content');
    if (!content) return;

    // Сохраняем разметку текста
    const contentHtml = content.innerHTML;

    // Функция отрисовки и позиционирования тултипа
    const showTooltip = () => {
      if (activeTooltip) hideTooltip();

      // Создаем новый элемент в body
      const clone = document.createElement('div');
      // Присваиваем те же классы, что и у оригинального контента, добавляя is-active
      clone.className = `${content.className} is-active`;
      clone.innerHTML = contentHtml;

      // Стили для позиционирования
      Object.assign(clone.style, {
        position: 'absolute',
        display: 'block', // Гарантируем видимость
        pointerEvents: 'auto' // Разрешаем выделять текст/кликать по ссылкам внутри
      });

      tooltipContainer.appendChild(clone);
      activeTooltip = clone;

      // Считаем координаты
      positionTooltip(tooltip, clone);
    };

    const hideTooltip = () => {
      if (activeTooltip) {
        activeTooltip.remove();
        activeTooltip = null;
      }
    };

    // --- ДЕСКТОП (Наведение мыши) ---
    tooltip.addEventListener('mouseenter', showTooltip);
    tooltip.addEventListener('mouseleave', hideTooltip);

    // --- МОБИЛКИ / ТАЧПАДЫ (Клик / Тап) ---
    tooltip.addEventListener('click', (e) => {
      e.stopPropagation(); // Останавливаем всплытие, чтобы боди не закрывал тултип мгновенно

      // Если кликнули по иконке, а тултип уже открыт — закрываем его
      if (activeTooltip && activeTooltip.dataset.triggerId === tooltip.className) {
        hideTooltip();
      } else {
        showTooltip();
        if (activeTooltip) activeTooltip.dataset.triggerId = tooltip.className;
      }
    });
  });

  // Закрытие тултипа при клике в любое другое место экрана (для мобилок)
  document.addEventListener('click', (e) => {
    if (activeTooltip && !activeTooltip.contains(e.target)) {
      activeTooltip.remove();
      activeTooltip = null;
    }
  });

  document.addEventListener('touchmove', (e) => {
    if (activeTooltip && !activeTooltip.contains(e.target)) {
      activeTooltip.remove();
      activeTooltip = null;
    }
  });

  // Функция точного расчета координат
  function positionTooltip(trigger, clone) {
    const triggerRect = trigger.getBoundingClientRect();
    const cloneRect = clone.getBoundingClientRect();

    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

    // Сначала очищаем старые модификаторы для чистого замера
    clone.classList.remove('tooltip__content--left', 'tooltip__content--right');

    // Идеальное положение: сверху по центру иконки (отступ 13px — подняли выше на 5px)
    const centerLeft = triggerRect.left + scrollLeft + (triggerRect.width / 2) - (cloneRect.width / 2);
    let top = triggerRect.top + scrollTop - cloneRect.height - 13;
    let left = centerLeft;

    // Ищем ближайшего родителя по списку селекторов для проверки его границ
    const boundaryParent = trigger.closest(boundarySelectors.join(','));

    // Определяем максимальные рамки (Экран или Родительский блок)
    let maxRight = window.innerWidth + scrollLeft;
    let minLeft = scrollLeft;

    if (boundaryParent) {
      const parentRect = boundaryParent.getBoundingClientRect();
      maxRight = Math.min(maxRight, parentRect.right + scrollLeft);
      minLeft = Math.max(minLeft, parentRect.left + scrollLeft);
    }

    // Умный разворот вниз, если сверху тултип вылетает за верхний край экрана
    if (triggerRect.top - cloneRect.height - 13 < 0) {
      top = triggerRect.bottom + scrollTop + 13;
    }

    // --- ИСПРАВЛЕННАЯ ЛОГИКА ДОБАВЛЕНИЯ КЛАССОВ ---

    // 1. Проверяем выход за ПРАВУЮ границу (экрана или .info)
    if (centerLeft + cloneRect.width > maxRight) {
      // Прижимаем ПРАВЫЙ край тултипа к ПРАВОМУ краю иконки
      left = triggerRect.right + scrollLeft - cloneRect.width;
      // ИСПРАВЛЕНО: теперь добавляется класс --right
      clone.classList.add('tooltip__content--right');
    }
    // 2. Проверяем выход за ЛЕВУЮ границу (экрана или .info)
    else if (centerLeft < minLeft) {
      // Прижимаем ЛЕВЫЙ край тултипа к ЛЕВУМУ краю иконки
      left = triggerRect.left + scrollLeft;
      // ИСПРАВЛЕНО: теперь добавляется класс --left
      clone.classList.add('tooltip__content--left');
    }

    clone.style.top = `${top}px`;
    clone.style.left = `${left}px`;
  }
});

//# sourceMappingURL=app.js.map
