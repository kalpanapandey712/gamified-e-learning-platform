// Homepage hero slider (pure JS, black & white theme).
// - Auto slides every 3.5s
// - Left/right arrows
// - Dots indicator
// - Touch swipe support

(function () {
    function init() {
        const hero = document.getElementById('homeHero');
        if (!hero) return;

        const slides = Array.from(hero.querySelectorAll('.hero-slide'));
        const dots = Array.from(hero.querySelectorAll('.hero-carousel__dot'));
        const prevBtn = hero.querySelector('.hero-carousel__arrow--prev');
        const nextBtn = hero.querySelector('.hero-carousel__arrow--next');

        if (!slides.length || !dots.length) return;

        let index = slides.findIndex((s) => s.classList.contains('is-active'));
        if (index < 0) index = 0;

        let timer = null;
        const AUTO_MS = 3800;
        const SWIPE_THRESHOLD = 50;

        function setActive(nextIndex) {
            index = (nextIndex + slides.length) % slides.length;

            slides.forEach((s, i) => {
                s.classList.toggle('is-active', i === index);
            });

            dots.forEach((d, i) => {
                d.classList.toggle('is-active', i === index);
                d.setAttribute('aria-selected', i === index ? 'true' : 'false');
            });
        }

        function next() {
            setActive(index + 1);
        }

        function prev() {
            setActive(index - 1);
        }

        function pause() {
            if (timer) clearInterval(timer);
            timer = null;
        }

        function resume() {
            if (timer) clearInterval(timer);
            timer = setInterval(next, AUTO_MS);
        }

        // Bind controls
        prevBtn?.addEventListener('click', () => {
            pause();
            prev();
            resume();
        });

        nextBtn?.addEventListener('click', () => {
            pause();
            next();
            resume();
        });

        dots.forEach((dot, i) => {
            dot.addEventListener('click', () => {
                pause();
                setActive(i);
                resume();
            });
        });

        // Touch swipe
        let touchStartX = null;
        let touchEndX = null;
        hero.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches?.[0]?.screenX ?? null;
        });
        hero.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches?.[0]?.screenX ?? null;
            if (touchStartX === null || touchEndX === null) return;

            const dx = touchEndX - touchStartX;
            if (Math.abs(dx) < SWIPE_THRESHOLD) return;

            pause();
            if (dx > 0) prev();
            else next();
            resume();
        });

        // Start autoplay
        resume();
    }

    document.addEventListener('DOMContentLoaded', init);
})();

