// ===== ЖДЕМ ПОЛНОЙ ЗАГРУЗКИ СТРАНИЦЫ =====
window.addEventListener("load", () => {

    let seed = parseInt(prompt("Введите сид мира (число):", Math.floor(Math.random() * 999999)));
    if (isNaN(seed)) seed = 123456;

    window.WORLD_SEED = seed;
    console.log("Сид мира:", window.WORLD_SEED);

    // Теперь грузим игру
    startGame();
});


// ===== ОТДЕЛЯЕМ ИМПОРТЫ В ФУНКЦИЮ =====
function startGame() {
    import('./worldgen');
    import('./decorator');
    import('./decorator2');
    import('./bushes');
    import('./animals');
    import('./entities');
    import('./actions');

}
