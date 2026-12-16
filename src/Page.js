/*
    displays page content
    and game cards
*/

export function getGamesPerPage(gamesContainer, nav, paginationContainer) {
    const containerWidth = gamesContainer.clientWidth;
    const usableHeight = window.innerHeight - nav.offsetHeight - paginationContainer.offsetHeight - 40;
    const cardWidth = 200;
    const cardHeight = 230;
    const columns = Math.max(1, Math.floor(containerWidth / cardWidth));
    const rows = Math.max(1, Math.floor(usableHeight / cardHeight));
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

// Adds lightweight sparkle effects without changing how a game launches.
function addCardSparkles(card) {
    const sparkleLayer = document.createElement('div');
    sparkleLayer.className = 'card-sparkle-layer';
    sparkleLayer.setAttribute('aria-hidden', 'true');

    for (let i = 0; i < 9; i++) {
        const sparkle = document.createElement('span');
        sparkle.className = 'ambient-sparkle';
        sparkleLayer.appendChild(sparkle);
    }
    card.appendChild(sparkleLayer);

    let lastSparkleAt = 0;
    let activeParticles = 0;

    card.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch') return;
        const now = performance.now();
        if (now - lastSparkleAt < 55 || activeParticles >= 14) return;
        lastSparkleAt = now;

        const bounds = card.getBoundingClientRect();
        const particle = document.createElement('span');
        particle.className = Math.random() > 0.58 ? 'mouse-sparkle ripple' : 'mouse-sparkle';
        particle.style.left = (event.clientX - bounds.left) + 'px';
        particle.style.top = (event.clientY - bounds.top) + 'px';
        particle.style.setProperty('--sparkle-drift-x', (Math.random() * 34 - 17) + 'px');
        particle.style.setProperty('--sparkle-drift-y', (-12 - Math.random() * 28) + 'px');

        sparkleLayer.appendChild(particle);
        activeParticles++;
        particle.addEventListener('animationend', () => {
            particle.remove();
            activeParticles = Math.max(0, activeParticles - 1);
        }, { once: true });
    });
}

export function renderPage(gamesContainer, games, currentSort, searchInput, loadGame, currentPage, perPage) {
    gamesContainer.innerHTML = '';
    const nav = document.querySelector('nav');
    const sortedGames = getSortedGames(games, currentSort);

    function buildSearchRegex(input) {
        const escaped = input.replace(/[.*+?^$\\{}()|[\]]/g, '\\$&');
        return new RegExp(escaped.replace(/e/g, "[eé]").replace(/n/g, "[nñ]"), "i");
    }

    let regex;
    try {
        regex = buildSearchRegex(searchInput.value);
    } catch {
        regex = new RegExp(searchInput.value.replace(/[.*+?^$\\{}()|[\]]/g, '\\$&'), "i");
    }

    const filtered = sortedGames.filter(g => regex.test(g.name));
    const pageGames = filtered.slice((currentPage - 1) * perPage, (currentPage - 1) * perPage + perPage);
    const cardWidth = 180;
    const cardGap = 20;
    const columns = Math.max(1, Math.floor(gamesContainer.clientWidth / (cardWidth + cardGap)));
    const rows = Math.ceil(pageGames.length / columns);

    gamesContainer.style.display = 'flex';
    gamesContainer.style.flexDirection = 'column';
    gamesContainer.style.gap = cardGap + 'px';
    gamesContainer.style.position = 'relative';

    for (let r = 0; r < rows; r++) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'game-row';
        rowDiv.style.display = 'flex';
        rowDiv.style.gap = cardGap + 'px';

        const rowGames = pageGames.slice(r * columns, r * columns + columns);
        const isLastRow = r === rows - 1;
        if (isLastRow && rowGames.length < columns) {
            rowDiv.style.paddingLeft = '24px';
            rowDiv.style.justifyContent = 'left';
        } else {
            rowDiv.style.justifyContent = 'center';
            rowDiv.style.paddingLeft = '0';
        }

        rowGames.forEach((game, idx) => {
            const card = document.createElement('div');
            card.className = 'game-card';
            card.tabIndex = 0;
            card.setAttribute('role', 'button');
            card.setAttribute('aria-label', 'Play ' + game.name);

            const favorites = new Set(JSON.parse(localStorage.getItem("Vertex3.favorites") || "[]"));
            const favoriteButton = document.createElement('button');
            favoriteButton.className = "favorite-button";
            favoriteButton.type = "button";
            favoriteButton.setAttribute("aria-label", favorites.has(game.name) ? 'Remove ' + game.name + ' from favorites' : 'Add ' + game.name + ' to favorites');
            favoriteButton.textContent = favorites.has(game.name) ? "★" : "☆";
            if (favorites.has(game.name)) favoriteButton.classList.add("favorited");

            favoriteButton.onclick = event => {
                event.stopPropagation();
                const saved = new Set(JSON.parse(localStorage.getItem("Vertex3.favorites") || "[]"));
                if (saved.has(game.name)) saved.delete(game.name);
                else saved.add(game.name);
                localStorage.setItem("Vertex3.favorites", JSON.stringify([...saved]));
                renderPage(gamesContainer, games, currentSort, searchInput, loadGame, currentPage, perPage);
            };
            card.appendChild(favoriteButton);

            if (game.new === "true") card.classList.add("new");
            const title = document.createElement('h3');
            title.textContent = game.name;
            let fontSize = "1.7em";
            if (game.name.length > 28) fontSize = Math.max(10, 16 - (game.name.length - 28) * 0.5);
            title.style.fontSize = fontSize + 'px';

            const image = document.createElement('img');
            image.src = game.icon;
            image.alt = game.name;
            card.appendChild(image);

            if (game.new === "true") {
                const ribbon = document.createElement("div");
                ribbon.textContent = "NEW";
                ribbon.className = "ribbon";
                card.appendChild(ribbon);
            }
            card.appendChild(title);
            addCardSparkles(card);

            card.style.opacity = 0;
            card.style.transform = 'translateY(20px)';
            card.onclick = () => loadGame(game.url, game.name, nav);
            card.onkeydown = event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    loadGame(game.url, game.name, nav);
                }
            };
            rowDiv.appendChild(card);

            setTimeout(() => {
                card.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
                card.style.opacity = 1;
                card.style.transform = 'translateY(0)';
            }, (r * columns + idx) * 50);
        });
        gamesContainer.appendChild(rowDiv);
    }
    gamesContainer.style.height = (rows * (220 + cardGap)) + 'px';
}
