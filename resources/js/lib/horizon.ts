// One horizon wipe as a block enters the viewport — the same bottom-edge
// opening as the field photographs. Content already on screen stays still,
// and a revealed block does not close again on the way back up.

const CARD_SELECTOR = [
    '#main :is(ul, ol):not(.flex):not(.news-marquee):not(.chronicle-list) > li',
    '#main article:not(.chronicle-entry)',
].join(', ');

const ROOT_SELECTOR = [
    '#main > header.page-hero',
    '#main > section',
    '#main .chronicle-year',
    '#main > div > *:not(nav):not(.chronicle)',
    'footer > div:last-child',
].join(', ');

const COMPOSED = 'section.overflow-hidden, .field-photo';

export function mountHorizon(root: HTMLElement | null): () => void {
    if (!root) {
        return () => {};
    }

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let alive = true;
    let observer: IntersectionObserver | null = null;

    const arm = (reason: 'mount' | 'mutate') => {
        if (!alive) {
            return;
        }

        const plates = collectPlates(root);
        const next = new Set(plates);

        root.querySelectorAll<HTMLElement>('[data-horizon-plate]').forEach(
            (el) => {
                if (next.has(el)) {
                    return;
                }

                delete el.dataset.horizonPlate;
                delete el.dataset.horizonI;
                observer?.unobserve(el);
            },
        );

        if (motion.matches) {
            return;
        }

        assignStagger(plates);

        for (const el of plates) {
            const state = el.dataset.horizonPlate;

            if (state === 'in' || state === 'shown' || state === 'wait') {
                continue;
            }

            if (reason === 'mount' && inView(el)) {
                el.dataset.horizonPlate = 'shown';
                continue;
            }

            if (inView(el)) {
                reveal(el);
                continue;
            }

            el.dataset.horizonPlate = 'wait';
            observer?.observe(el);
        }
    };

    observer = new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) {
                    continue;
                }

                const el = entry.target as HTMLElement;
                observer?.unobserve(el);
                reveal(el);
            }
        },
        { rootMargin: '0px 0px -32px 0px', threshold: 0 },
    );

    arm('mount');

    const mutations = new MutationObserver(() => arm('mutate'));
    mutations.observe(root, { childList: true, subtree: true });

    const onMotion = () => {
        root.querySelectorAll<HTMLElement>('[data-horizon-plate]').forEach(
            (el) => {
                delete el.dataset.horizonPlate;
                delete el.dataset.horizonI;
            },
        );
        arm('mount');
    };

    motion.addEventListener('change', onMotion);

    const release = () => {
        root.querySelectorAll<HTMLElement>(
            '[data-horizon-plate="wait"]',
        ).forEach((el) => {
            if (!inView(el)) {
                return;
            }

            el.dataset.horizonPlate = 'shown';
            observer?.unobserve(el);
        });
    };

    const frame = window.requestAnimationFrame(release);
    window.addEventListener('load', release);

    return () => {
        alive = false;
        window.cancelAnimationFrame(frame);
        window.removeEventListener('load', release);
        motion.removeEventListener('change', onMotion);
        mutations.disconnect();
        observer?.disconnect();
        root.querySelectorAll<HTMLElement>('[data-horizon-plate]').forEach(
            (el) => {
                delete el.dataset.horizonPlate;
                delete el.dataset.horizonI;
            },
        );
    };
}

function collectPlates(root: ParentNode): HTMLElement[] {
    const plates: HTMLElement[] = [];
    const seen = new Set<HTMLElement>();

    const keep = (el: HTMLElement) => {
        if (seen.has(el) || el.closest('.field-photo') || el.matches('nav')) {
            return;
        }

        const box = el.getBoundingClientRect();

        if (box.width < 8 || box.height < 28) {
            return;
        }

        seen.add(el);
        plates.push(el);
    };

    const visit = (el: HTMLElement) => {
        if (el.closest('.field-photo') || el.matches('nav')) {
            return;
        }

        if (!hasAnimatedCard(el)) {
            keep(el);

            return;
        }

        for (const child of el.children) {
            if (child instanceof HTMLElement) {
                visit(child);
            }
        }
    };

    root.querySelectorAll<HTMLElement>(ROOT_SELECTOR).forEach((el) => {
        visit(el);
    });

    return plates;
}

function hasAnimatedCard(el: HTMLElement): boolean {
    for (const card of el.querySelectorAll<HTMLElement>(CARD_SELECTOR)) {
        if (card.closest(COMPOSED)) {
            continue;
        }

        return true;
    }

    return false;
}

function assignStagger(plates: HTMLElement[]) {
    const groups = new Map<HTMLElement, HTMLElement[]>();

    for (const el of plates) {
        if (el.tagName !== 'LI' || !el.parentElement) {
            delete el.dataset.horizonI;
            continue;
        }

        const list = groups.get(el.parentElement) ?? [];
        list.push(el);
        groups.set(el.parentElement, list);
    }

    for (const list of groups.values()) {
        const rows = new Map<number, HTMLElement[]>();

        for (const el of list) {
            const key = Math.round(el.getBoundingClientRect().top / 28);
            const row = rows.get(key) ?? [];
            row.push(el);
            rows.set(key, row);
        }

        for (const row of rows.values()) {
            row.forEach((el, index) => {
                const step = Math.min(index, 4);

                if (step > 0) {
                    el.dataset.horizonI = String(step);
                } else {
                    delete el.dataset.horizonI;
                }
            });
        }
    }
}

function reveal(el: HTMLElement) {
    if (el.matches(':focus-within')) {
        el.dataset.horizonPlate = 'shown';

        return;
    }

    el.dataset.horizonPlate = 'in';

    const finish = (event: AnimationEvent) => {
        if (event.target !== el || event.animationName !== 'horizon-open') {
            return;
        }

        el.removeEventListener('animationend', finish);
        el.dataset.horizonPlate = 'shown';
    };

    el.addEventListener('animationend', finish);
}

function inView(el: HTMLElement): boolean {
    const box = el.getBoundingClientRect();
    const height = window.innerHeight;
    const visible = Math.min(box.bottom, height) - Math.max(box.top, 0);

    return visible > 48 && box.top < height * 0.92;
}
