/*
    Displays the game library and responsive game cards.
*/


// Small, lightweight particle burst shared by favorites and interface buttons.
export function emitParticleBurst(element, options = {}) {
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = element.getBoundingClientRect();
    const symbols = options.symbols || ['✦', '✧', '✨', '⋆'];
    const count = options.count || 7;
    const distance = options.distance || 58;
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i / count) + (Math.random() - .5) * .38;
        const travel = distance * (.65 + Math.random() * .65);
        const particle = document.createElement('span');
        particle.className = 'vertex-burst-particle' + (options.star ? ' is-star-burst' : '');
        particle.textContent = symbols[i % symbols.length];
        particle.style.left = (rect.left + rect.width / 2) + 'px';
        particle.style.top = (rect.top + rect.height / 2) + 'px';
        particle.style.setProperty('--burst-x', (Math.cos(angle) * travel) + 'px');
        particle.style.setProperty('--burst-y', (Math.sin(angle) * travel) + 'px');
        particle.style.setProperty('--burst-rotate', ((Math.random() * 100 - 50) + 'deg'));
        particle.style.setProperty('--burst-delay', (Math.random() * 65) + 'ms');
        particle.style.setProperty('--burst-size', (options.star ? 15 + Math.random() * 9 : 12 + Math.random() * 7) + 'px');
        document.body.appendChild(particle);
        particle.addEventListener('animationend', () => particle.remove(), { once: true });
    }
}

export function getGamesPerPage(gamesContainer, nav, paginationContainer) {
    const containerWidth = gamesContainer.clientWidth || window.innerWidth;
    const usableHeight = window.innerHeight - nav.offsetHeight - paginationContainer.offsetHeight - 54;
    const cardMinWidth = window.innerWidth <= 520 ? 148 : 194;
    const gap = window.innerWidth <= 520 ? 12 : 18;
    const cardHeight = window.innerWidth <= 520 ? 224 : 258;
    const columns = Math.max(1, Math.floor((containerWidth + gap) / (cardMinWidth + gap)));
    const rows = Math.max(1, Math.floor((usableHeight + gap) / (cardHeight + gap)));
    return columns * rows;
}

export function getSortedGames(games, currentSort) {
    const launches = JSON.parse(localStorage.getItem("Vertex3.launches") || "{}");
    const favorites = new Set(JSON.parse(localStorage.getItem("Vertex3.favorites") || "[]"));
    const sorted = [...games];

    sorted.sort((a, b) => {
        const favoriteDifference = Number(favorites.has(b.name)) - Number(favorites.has(a.name));
        if (favoriteDifference !== 0) return favoriteDifference;
        if (currentSort === 'alphabet') return a.name.localeCompare(b.name);
        if (currentSort === 'launches') return (launches[b.name] || 0) - (launches[a.name] || 0);
        return 0;
    });
    return sorted;
}

// Keep sparkle particles clipped to the game artwork.
function addCardSparkles(artWrap) {
    const sparkleLayer = document.createElement('div');
    sparkleLayer.className = 'card-sparkle-layer';
    sparkleLayer.setAttribute('aria-hidden', 'true');

    for (let i = 0; i < 9; i++) {
        const sparkle = document.createElement('span');
        sparkle.className = 'ambient-sparkle';
        sparkleLayer.appendChild(sparkle);
    }
    artWrap.appendChild(sparkleLayer);

    let lastSparkleAt = 0;
    let activeParticles = 0;
    artWrap.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch') return;
        const now = performance.now();
        if (now - lastSparkleAt < 48 || activeParticles >= 12) return;
        lastSparkleAt = now;

        const bounds = artWrap.getBoundingClientRect();
        const particle = document.createElement('span');
        particle.className = Math.random() > 0.55 ? 'mouse-sparkle ripple' : 'mouse-sparkle';
        particle.style.left = (event.clientX - bounds.left) + 'px';
        particle.style.top = (event.clientY - bounds.top) + 'px';
        particle.style.setProperty('--sparkle-drift-x', (Math.random() * 30 - 15) + 'px');
        particle.style.setProperty('--sparkle-drift-y', (-10 - Math.random() * 24) + 'px');
        sparkleLayer.appendChild(particle);
        activeParticles++;

        particle.addEventListener('animationend', () => {
            particle.remove();
            activeParticles = Math.max(0, activeParticles - 1);
        }, { once: true });
    });
}

export function renderPage(gamesContainer, games, currentSort, searchInput, openGameDetails, currentPage, perPage) {
    gamesContainer.innerHTML = '';
    const sortedGames = getSortedGames(games, currentSort);
    const normalizeSearch = value => value.toLocaleLowerCase().replace(/é/g, 'e').replace(/ñ/g, 'n');
    const query = normalizeSearch(searchInput.value);
    const filtered = sortedGames.filter(game => normalizeSearch(game.name).includes(query));
    const pageGames = filtered.slice((currentPage - 1) * perPage, (currentPage - 1) * perPage + perPage);

    gamesContainer.classList.add('game-library-grid');
    gamesContainer.style.height = 'auto';

    pageGames.forEach((game, index) => {
        const card = document.createElement('article');
        card.className = 'game-card';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', 'View details for ' + game.name);

        const favorites = new Set(JSON.parse(localStorage.getItem("Vertex3.favorites") || "[]"));
        const favoriteButton = document.createElement('button');
        favoriteButton.className = 'favorite-button';
        favoriteButton.type = 'button';
        favoriteButton.setAttribute('aria-label', favorites.has(game.name) ? 'Remove ' + game.name + ' from favorites' : 'Add ' + game.name + ' to favorites');
        favoriteButton.setAttribute('aria-pressed', String(favorites.has(game.name)));
        favoriteButton.textContent = favorites.has(game.name) ? '★' : '☆';
        if (favorites.has(game.name)) favoriteButton.classList.add('favorited');

        favoriteButton.onclick = event => {
            event.stopPropagation();
            const saved = new Set(JSON.parse(localStorage.getItem("Vertex3.favorites") || "[]"));
            if (saved.has(game.name)) {
                saved.delete(game.name);
            } else {
                saved.add(game.name);
                emitParticleBurst(favoriteButton, { symbols: ['⭐', '🌟', '✨', '💫'], count: 13, distance: 82, star: true });
            }
            localStorage.setItem("Vertex3.favorites", JSON.stringify([...saved]));
            renderPage(gamesContainer, games, currentSort, searchInput, openGameDetails, currentPage, perPage);
        };
        card.appendChild(favoriteButton);

        if (game.new === "true") card.classList.add('new');

        const artWrap = document.createElement('div');
        artWrap.className = 'game-art-wrap';
        const image = document.createElement('img');
        image.src = game.icon;
        image.alt = game.name;
        image.loading = 'lazy';
        image.decoding = 'async';
        artWrap.appendChild(image);
        addCardSparkles(artWrap);

        if (game.new === "true") {
            const ribbon = document.createElement('span');
            ribbon.textContent = 'NEW';
            ribbon.className = 'ribbon';
            ribbon.setAttribute('aria-label', 'New game');
            artWrap.appendChild(ribbon);
        }
        card.appendChild(artWrap);

        const title = document.createElement('h3');
        title.textContent = game.name;
        card.appendChild(title);

        const launches = JSON.parse(localStorage.getItem("Vertex3.launches") || "{}");
        const playCount = launches[game.name] || 0;
        const meta = document.createElement('div');
        meta.className = 'game-card-meta';
        const status = document.createElement('span');
        status.className = 'game-card-status' + (game.new === "true" ? ' is-new' : '');
        status.textContent = game.new === "true" ? 'NEW' : (playCount > 0 ? 'PLAYED' : 'READY');
        meta.appendChild(status);
        if (playCount > 0) {
            const count = document.createElement('span');
            count.className = 'game-card-play-count';
            count.textContent = '▶ ' + playCount.toLocaleString() + (playCount === 1 ? ' PLAY' : ' PLAYS');
            meta.appendChild(count);
        }
        const genre = game.genre || game.category;
        if (genre) {
            const tag = document.createElement('span');
            tag.className = 'game-card-genre';
            tag.textContent = genre;
            meta.appendChild(tag);
        }
        card.appendChild(meta);

        card.style.setProperty('--card-order', index);
        card.onclick = () => openGameDetails(game, card);
        card.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openGameDetails(game, card);
            }
        };
        gamesContainer.appendChild(card);
    });
}
