/*
    Main code,
    ties everything together
*/


// removes comments from JSONC files before parsing (thanks html for not supporting JSONC out of the gate) (maybe in HTML6🙏)
import * as JSONC from './jsonc.js';

import { renderPage, getGamesPerPage, getSortedGames, emitParticleBurst } from './Page.js?v=card-effects-2';
import { renderPagination } from './Pagination.js';
import { loadGame, deleteFrame, getIframe } from './GameLoader.js';
import { SITE_BACKGROUND } from './site-config.js';

let games = [];
let currentPage = 1;
let currentSort = localStorage.getItem("Vertex3.sort");
const gamesContainer = document.getElementById('games');
const paginationContainer = document.getElementById('pagination');
const searchInput = document.getElementById('search');
const sortSelect = document.getElementById('sort');
const newGamesButton = document.getElementById('newGamesButton');
const favoritesButton = document.getElementById('favoritesButton');
const randomPickerButton = document.getElementById('randomPickerButton');
const wheelOverlay = document.getElementById('wheelOverlay');
const wheelClose = document.getElementById('wheelClose');
const wheelCanvas = document.getElementById('gameWheel');
const wheelSpinButton = document.getElementById('wheelSpinButton');
const wheelPlayButton = document.getElementById('wheelPlayButton');
const wheelResult = document.getElementById('wheelResult');
const wheelContext = wheelCanvas?.getContext('2d');
const gameDetailsOverlay = document.getElementById('gameDetailsOverlay');
const gameDetailsCard = document.getElementById('gameDetailsCard');
const gameDetailsClose = document.getElementById('gameDetailsClose');
const gameDetailsImage = document.getElementById('gameDetailsImage');
const gameDetailsRibbon = document.getElementById('gameDetailsRibbon');
const gameDetailsTitle = document.getElementById('gameDetailsTitle');
const gameDetailsDescription = document.getElementById('gameDetailsDescription');
const gameDetailsPlay = document.getElementById('gameDetailsPlay');
const gameDetailsFavorite = document.getElementById('gameDetailsFavorite');
let selectedDetailsGame = null;
let detailsClosing = false;
let selectedWheelGame = null;
let wheelSpinning = false;
let showNewOnly = false;
let showFavoritesOnly = false;

const nav = document.querySelector('nav');
[...nav.children].forEach(elem =>
    elem.addEventListener('click', () => deleteFrame())
);

if (!currentSort) sortSelect.value = "";
else sortSelect.value = currentSort;

function update(page = 1) {
    currentPage = page;
    const perPage = getGamesPerPage(gamesContainer, nav, paginationContainer);
    const visibleGames = games.filter(game => {
        if (showNewOnly && game.new !== "true") return false;
        if (showFavoritesOnly && !getFavorites().has(game.name)) return false;
        return true;
    });
    renderPage(gamesContainer, visibleGames, currentSort, searchInput, openGameDetails, currentPage, perPage);
    renderPagination(paginationContainer, visibleGames, currentSort, searchInput, currentPage, perPage, update);
}

function getFavorites() {
    try {
        return new Set(JSON.parse(localStorage.getItem("Vertex3.favorites") || "[]"));
    } catch {
        return new Set();
    }
}

function refresh() { update(1); }

function syncDetailsFavoriteButton() {
    if (!gameDetailsFavorite || !selectedDetailsGame) return;
    const isFavorite = getFavorites().has(selectedDetailsGame.name);
    gameDetailsFavorite.textContent = isFavorite ? "★ Favorited" : "☆ Favorite";
    gameDetailsFavorite.classList.toggle("is-favorited", isFavorite);
    gameDetailsFavorite.setAttribute("aria-pressed", String(isFavorite));
    gameDetailsFavorite.setAttribute(
        "aria-label",
        isFavorite
            ? "Remove " + selectedDetailsGame.name + " from favorites"
            : "Add " + selectedDetailsGame.name + " to favorites"
    );
}

// Give every ordinary button a quick sparkle burst on activation.
document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || button.classList.contains('favorite-button') || button.classList.contains('game-details-favorite')) return;
    emitParticleBurst(button, { symbols: ['✦', '✧', '✨', '⋆'], count: 7, distance: 54 });
});

searchInput.addEventListener('input', refresh);
window.addEventListener('resize', refresh);
favoritesButton.addEventListener('click', () => {
    showFavoritesOnly = !showFavoritesOnly;
    favoritesButton.classList.toggle('active', showFavoritesOnly);
    favoritesButton.setAttribute('aria-pressed', String(showFavoritesOnly));
    refresh();
});

newGamesButton.addEventListener('click', () => {
    showNewOnly = !showNewOnly;
    newGamesButton.classList.toggle('active', showNewOnly);
    newGamesButton.setAttribute('aria-pressed', String(showNewOnly));
    refresh();
});

sortSelect.addEventListener('change', () => {
    currentSort = sortSelect.value;
    localStorage.setItem("Vertex3.sort", currentSort);
    refresh();
});


// toggle fullscreen
function ToggleFullscreen() {
    const iframe = getIframe();
    const element = iframe || document.body;

    if (document.fullscreenElement === element) {
        document.exitFullscreen();
    } else {
        element.requestFullscreen();
        if (iframe) iframe.focus();
    }
}
nav.addEventListener("click", element => {
    if (element.target === nav) {
        ToggleFullscreen();
    }
});

// Load games from JSONC
fetch('content.jsonc?' + Date.now())
    .then(res => res.text())
    .then(text => {
        const cleanText = JSONC.clean(text);
        let data;
        try {
            data = JSON.parse(cleanText);
        } catch (err) {
            console.error('Failed to parse JSONC:', err);
            return;
        }
        games = (data.games || []).filter(game => !game.hidden);
        drawGameWheel();
        if (wheelSpinButton) wheelSpinButton.disabled = games.length === 0;
        refresh();
    })
    .catch(err => console.error('Failed to load JSONC:', err));

// Expose global loader
window.Vertex3 = window.Vertex3 || {};
window.Vertex3.LoadGame = (url, gameName, nav) => loadGame(url, gameName, nav);


// Custom site background is controlled only through src/site-config.js.
function applySiteBackground() {
    const path = String(SITE_BACKGROUND || '').trim().replace(/\\/g, '/').replace(/^\//, '');
    const main = document.querySelector('main');

    if (!main || !path || !path.startsWith('icon/')) return;

    // Apply the image directly to <main> so the relative path is resolved
    // from the site root, not from assets/css/style.css.
    main.style.backgroundColor = 'transparent';
    main.style.backgroundImage = `url("${path.replace(/"/g, '%22')}")`;
    main.style.backgroundPosition = 'center';
    main.style.backgroundSize = 'cover';
    main.style.backgroundRepeat = 'no-repeat';
    main.style.backgroundAttachment = 'fixed';
}

applySiteBackground();

// Game details popup. Artwork and title mirror the grid card.
function openGameDetails(game, sourceCard) {
    if (!gameDetailsOverlay || detailsClosing) return;
    selectedDetailsGame = game;
    gameDetailsImage.src = game.icon;
    gameDetailsImage.alt = game.name;
    gameDetailsTitle.textContent = game.name;
    gameDetailsDescription.textContent = game.description || 'Explore this game, learn its mechanics, and complete its challenges.';
    syncDetailsFavoriteButton();
    gameDetailsRibbon.hidden = game.new !== "true";
    gameDetailsOverlay.hidden = false;
    gameDetailsOverlay.classList.remove('is-closing');
    gameDetailsCard.classList.remove('is-closing');
    gameDetailsCard.style.setProperty('--card-start-scale', sourceCard ? '0.42' : '0.82');
    requestAnimationFrame(() => gameDetailsOverlay.classList.add('is-open'));
    window.setTimeout(() => gameDetailsClose?.focus(), 80);
}
function closeGameDetails() {
    if (!gameDetailsOverlay || gameDetailsOverlay.hidden || detailsClosing) return;
    detailsClosing = true;
    gameDetailsOverlay.classList.remove('is-open');
    gameDetailsCard.classList.add('is-closing');
    window.setTimeout(() => {
        gameDetailsOverlay.hidden = true;
        gameDetailsCard.classList.remove('is-closing');
        detailsClosing = false;
        selectedDetailsGame = null;
    }, 240);
}
gameDetailsFavorite?.addEventListener('click', () => {
    if (!selectedDetailsGame) return;
    const favorites = getFavorites();
    if (favorites.has(selectedDetailsGame.name)) favorites.delete(selectedDetailsGame.name);
    else {
        favorites.add(selectedDetailsGame.name);
        emitParticleBurst(gameDetailsFavorite, { symbols: ['⭐', '🌟', '✨', '💫'], count: 13, distance: 82, star: true });
    }
    localStorage.setItem("Vertex3.favorites", JSON.stringify([...favorites]));
    syncDetailsFavoriteButton();
    refresh();
});
gameDetailsClose?.addEventListener('click', closeGameDetails);
gameDetailsOverlay?.addEventListener('click', event => {
    if (event.target === gameDetailsOverlay) closeGameDetails();
});
gameDetailsPlay?.addEventListener('click', () => {
    if (!selectedDetailsGame) return;
    const game = selectedDetailsGame;
    closeGameDetails();
    window.setTimeout(() => loadGame(game.url, game.name, nav), 120);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && gameDetailsOverlay && !gameDetailsOverlay.hidden) closeGameDetails();
});

// Random game wheel. It uses the same games array as the game grid, so it
// automatically stays in sync when content.jsonc is updated.
function drawGameWheel() {
    if (!wheelContext || !games.length) return;

    const ctx = wheelContext;
    const center = wheelCanvas.width / 2;
    const radius = center - 12;
    const slice = (Math.PI * 2) / games.length;
    const colors = ['#9f2633', '#f0e8dc', '#263b59', '#d5a84f'];

    ctx.clearRect(0, 0, wheelCanvas.width, wheelCanvas.height);
    ctx.save();
    ctx.translate(center, center);

    games.forEach((game, index) => {
        const start = -Math.PI / 2 + index * slice;
        const end = start + slice;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, start, end);
        ctx.closePath();
        ctx.fillStyle = colors[index % colors.length];
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 16, 20, .75)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();
        ctx.rotate(start + slice / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const fontSize = Math.max(8, Math.min(18, 760 / games.length));
        ctx.font = `600 ${fontSize}px Inter, Arial, sans-serif`;
        ctx.fillStyle = index % colors.length === 1 ? '#211b1b' : '#fff';
        let label = game.name;
        const maxWidth = radius * .52;
        while (label.length > 4 && ctx.measureText(label).width > maxWidth) {
            label = label.slice(0, -2).trimEnd() + '…';
        }
        ctx.fillText(label, radius - 24, 0, maxWidth);
        ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#171717';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f3e8d8';
    ctx.stroke();
    ctx.restore();
}

function openGameWheel() {
    if (!games.length || wheelSpinning) return;
    wheelOverlay.hidden = false;
    wheelResult.textContent = 'Ready when you are.';
    wheelPlayButton.hidden = true;
    selectedWheelGame = null;
    wheelSpinButton.hidden = false;
    wheelSpinButton.disabled = false;
    wheelSpinButton.textContent = 'Spin the Wheel';
    wheelCanvas.style.transition = 'none';
    wheelCanvas.style.transform = 'rotate(0deg)';
}

function closeGameWheel() {
    if (wheelSpinning) return;
    wheelOverlay.hidden = true;
}

randomPickerButton?.addEventListener('click', openGameWheel);
wheelClose?.addEventListener('click', closeGameWheel);
wheelOverlay?.addEventListener('click', event => {
    if (event.target === wheelOverlay) closeGameWheel();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && wheelOverlay && !wheelOverlay.hidden) closeGameWheel();
});

wheelSpinButton?.addEventListener('click', () => {
    if (wheelSpinning || !games.length) return;

    wheelSpinning = true;
    wheelSpinButton.disabled = true;
    wheelPlayButton.hidden = true;
    wheelResult.textContent = 'The wheel is deciding…';

    const winnerIndex = Math.floor(Math.random() * games.length);
    const sliceDegrees = 360 / games.length;
    const stopOffset = (360 - ((winnerIndex + .5) * sliceDegrees % 360)) % 360;
    const totalRotation = 360 * 7 + stopOffset;

    wheelCanvas.style.transition = 'none';
    wheelCanvas.style.transform = 'rotate(0deg)';
    void wheelCanvas.offsetWidth;
    requestAnimationFrame(() => {
        wheelCanvas.style.transition = 'transform 5.2s cubic-bezier(.12,.72,.12,1)';
        wheelCanvas.style.transform = `rotate(${totalRotation}deg)`;
    });

    window.setTimeout(() => {
        selectedWheelGame = games[winnerIndex];
        wheelResult.textContent = `The wheel picked: ${selectedWheelGame.name}!`;
        wheelSpinButton.disabled = false;
        wheelSpinButton.textContent = 'Spin Again';
        wheelPlayButton.hidden = false;
        wheelSpinning = false;
    }, 5400);
});

wheelPlayButton?.addEventListener('click', () => {
    if (!selectedWheelGame) return;
    closeGameWheel();
    loadGame(selectedWheelGame.url, selectedWheelGame.name, nav);
});
