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
