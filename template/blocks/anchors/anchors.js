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

