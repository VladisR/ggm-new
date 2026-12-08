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
