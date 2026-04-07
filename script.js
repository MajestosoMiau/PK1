// ============================================
// PIXEL KINGDOM SLOTS - COMPLETE REWRITE
// ============================================

// Symbol Configuration
const SYMBOLS_CONFIG = [
    { symbol: '9', name: 'Nine', value: 1, weight: 50, color: '#fff' },
    { symbol: '10', name: 'Ten', value: 1, weight: 48, color: '#fff' },
    { symbol: 'J', name: 'Jack', value: 2, weight: 45, color: '#ffd700' },
    { symbol: 'Q', name: 'Queen', value: 3, weight: 40, color: '#ffd700' },
    { symbol: 'K', name: 'King', value: 5, weight: 35, color: '#ffa500' },
    { symbol: 'A', name: 'Ace', value: 8, weight: 30, color: '#ffa500' },
    { symbol: '⚔️', name: 'Sword', value: 15, weight: 20, color: '#ff6b6b' },
    { symbol: '🛡️', name: 'Shield', value: 25, weight: 15, color: '#4ecdc4' },
    { symbol: '👑', name: 'Crown (Wild)', value: 50, weight: 8, color: '#ffd700', isWild: true },
    { symbol: '⭐', name: 'Star (Scatter)', value: 100, weight: 5, color: '#ffed4a', isScatter: true }
];

// Calculate total weight
const TOTAL_WEIGHT = SYMBOLS_CONFIG.reduce((sum, s) => sum + s.weight, 0);

// Game State
let balance = 1000;
let currentBet = 10;
let isSpinning = false;
let freeSpinsMode = false;
let freeSpinsRemaining = 0;
let freeSpinsMultiplier = 2;
let totalSpins = 0;
let totalWon = 0;
let totalBet = 0;

// DOM Elements
const balanceEl = document.getElementById('balance');
const betEl = document.getElementById('bet');
const betAmountSpan = document.getElementById('betAmount');
const messageEl = document.getElementById('message');
const spinBtn = document.getElementById('spinBtn');
const decreaseBetBtn = document.getElementById('decreaseBet');
const increaseBetBtn = document.getElementById('increaseBet');
const infoBtn = document.getElementById('infoBtn');
const modal = document.getElementById('paytableModal');
const closeBtn = document.querySelector('.close-btn');
const rtpEl = document.getElementById('rtp');
const bonusDisplay = document.getElementById('bonusDisplay');
const freeSpinsLeftSpan = document.getElementById('freeSpinsLeft');

// Get all reels
const reels = [];
for (let i = 0; i < 6; i++) {
    reels.push(document.getElementById(`reel${i}`));
}

// Get weighted random symbol
function getWeightedRandomSymbol() {
    let random = Math.random() * TOTAL_WEIGHT;
    let accumulator = 0;
    
    for (const symbolConfig of SYMBOLS_CONFIG) {
        accumulator += symbolConfig.weight;
        if (random <= accumulator) {
            return symbolConfig.symbol;
        }
    }
    return SYMBOLS_CONFIG[0].symbol;
}

// Get symbol config
function getSymbolConfig(symbol) {
    return SYMBOLS_CONFIG.find(s => s.symbol === symbol);
}

// Check payline (left to right only)
function checkPayline(rowSymbols, bet) {
    let streak = 1;
    const firstSymbol = rowSymbols[0];
    const firstConfig = getSymbolConfig(firstSymbol);
    
    // Wild handling - check if first symbol is wild
    let actualSymbol = firstSymbol;
    if (firstConfig?.isWild && rowSymbols[1]) {
        actualSymbol = rowSymbols[1];
    }
    
    // Count consecutive matching symbols from left
    for (let i = 1; i < rowSymbols.length; i++) {
        const currentSymbol = rowSymbols[i];
        const currentConfig = getSymbolConfig(currentSymbol);
        
        // Check if matches (considering wilds)
        const matches = (currentSymbol === actualSymbol) || 
                       (currentConfig?.isWild && actualSymbol !== '⭐') ||
                       (firstConfig?.isWild && currentSymbol === actualSymbol);
        
        if (matches) {
            streak++;
        } else {
            break;
        }
    }
    
    if (streak < 3) return 0;
    
    // Get value of the actual symbol (not wild)
    const symbolConfig = getSymbolConfig(actualSymbol);
    if (!symbolConfig || symbolConfig.isScatter) return 0;
    
    // Streak multiplier: 3=1x, 4=2x, 5=4x, 6=8x
    const streakMultiplier = Math.pow(2, streak - 3);
    let winAmount = bet * symbolConfig.value * streakMultiplier;
    
    // Apply free spins multiplier
    if (freeSpinsMode) {
        winAmount *= freeSpinsMultiplier;
    }
    
    return Math.floor(winAmount);
}

// Check for scatters (anywhere on reels)
function checkScatters(grid, bet) {
    let scatterCount = 0;
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 6; col++) {
            if (grid[row][col] === '⭐') {
                scatterCount++;
            }
        }
    }
    
    if (scatterCount >= 3) {
        const freeSpins = 10;
        if (!freeSpinsMode) {
            freeSpinsMode = true;
            freeSpinsRemaining = freeSpins;
            showBonusActivation(scatterCount, freeSpins);
        } else {
            freeSpinsRemaining += freeSpins;
            showMessage(`✨ EXTRA FREE SPINS! +${freeSpins} spins added! ✨`);
        }
        updateFreeSpinsDisplay();
        return freeSpins * 5 * bet; // Scatter win
    }
    return 0;
}

// Calculate all paylines
function calculateAllWinnings(grid, bet) {
    let totalWin = 0;
    let winLines = [];
    const paylineNames = ['Top', 'Middle', 'Bottom'];
    
    // Check each row (payline)
    for (let row = 0; row < 3; row++) {
        const rowSymbols = grid[row];
        const winAmount = checkPayline(rowSymbols, bet);
        
        if (winAmount > 0) {
            totalWin += winAmount;
            const streak = getStreakLength(rowSymbols);
            const symbol = rowSymbols[0];
            const symbolConfig = getSymbolConfig(symbol);
            const displaySymbol = symbolConfig?.isWild ? rowSymbols[1] || symbol : symbol;
            winLines.push({
                line: paylineNames[row],
                streak: streak,
                symbol: displaySymbol,
                amount: winAmount
            });
            
            // Highlight winning payline
            highlightPayline(row, true);
        } else {
            highlightPayline(row, false);
        }
    }
    
    // Check scatters
    const scatterWin = checkScatters(grid, bet);
    if (scatterWin > 0) {
        totalWin += scatterWin;
        winLines.push({
            line: 'SCATTER',
            streak: '⭐',
            symbol: 'Star',
            amount: scatterWin
        });
    }
    
    return { totalWin, winLines };
}

// Get streak length
function getStreakLength(symbols) {
    let streak = 1;
    for (let i = 1; i < symbols.length; i++) {
        if (symbols[i] === symbols[0]) streak++;
        else break;
    }
    return streak;
}

// Highlight payline
function highlightPayline(row, active) {
    const paylineClass = row === 0 ? 'top-line' : row === 1 ? 'middle-line' : 'bottom-line';
    const element = document.querySelector(`.${paylineClass}`);
    if (active) {
        element.classList.add('payline-active');
        setTimeout(() => {
            element.classList.remove('payline-active');
        }, 1500);
    }
}

// Generate random grid
function generateRandomGrid() {
    const grid = [];
    for (let row = 0; row < 3; row++) {
        grid[row] = [];
        for (let col = 0; col < 6; col++) {
            grid[row][col] = getWeightedRandomSymbol();
        }
    }
    return grid;
}

// Show bonus activation
function showBonusActivation(scatterCount, freeSpins) {
    bonusDisplay.style.display = 'block';
    const bonusMessage = document.getElementById('bonusMessage');
    bonusMessage.innerHTML = `🎉 ${scatterCount} SCATTERS! ${freeSpins} FREE SPINS! 🎉<br>All wins are 2x!`;
    freeSpinsLeftSpan.textContent = freeSpinsRemaining;
    
    setTimeout(() => {
        bonusDisplay.style.display = 'none';
    }, 3000);
    
    showMessage(`✨ BONUS! ${freeSpins} Free Spins activated! All wins 2x! ✨`);
}

// Update free spins display
function updateFreeSpinsDisplay() {
    if (freeSpinsMode && freeSpinsRemaining > 0) {
        document.querySelector('.bonus-counter').style.display = 'block';
        freeSpinsLeftSpan.textContent = freeSpinsRemaining;
    } else if (freeSpinsRemaining === 0) {
        freeSpinsMode = false;
        document.querySelector('.bonus-counter').style.display = 'none';
        showMessage('Free spins complete! Back to normal mode.');
    }
}

// Update UI
function updateUI() {
    balanceEl.textContent = Math.floor(balance);
    betEl.textContent = currentBet;
    betAmountSpan.textContent = currentBet;
    
    if (totalBet > 0) {
        const currentRTP = (totalWon / totalBet) * 100;
        rtpEl.textContent = currentRTP.toFixed(1);
    }
}

function showMessage(msg, isError = false) {
    messageEl.textContent = msg;
    messageEl.style.color = isError ? '#ff6b6b' : '#ffd700';
    setTimeout(() => {
        if (messageEl.textContent === msg) {
            messageEl.style.color = '#ffd700';
        }
    }, 3000);
}

// Animation variables
let animationInterval = null;

// Spin animation
async function spinReels() {
    if (isSpinning) return;
    if (balance < currentBet && !freeSpinsMode) {
        showMessage("Insufficient balance! Game Over!", true);
        return;
    }
    
    isSpinning = true;
    
    // Deduct bet (only if not free spin)
    if (!freeSpinsMode) {
        balance -= currentBet;
        totalBet += currentBet;
    } else {
        showMessage(`🎲 FREE SPIN ${freeSpinsRemaining} left! All wins 2x! 🎲`);
    }
    
    updateUI();
    spinBtn.disabled = true;
    
    // Start spinning animation
    animationInterval = setInterval(() => {
        for (let col = 0; col < 6; col++) {
            for (let row = 0; row < 3; row++) {
                reels[col].children[row].textContent = getWeightedRandomSymbol();
                reels[col].children[row].classList.add('symbol-spinning');
            }
        }
    }, 80);
    
    // Spin duration
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Stop animation
    clearInterval(animationInterval);
    for (let col = 0; col < 6; col++) {
        for (let row = 0; row < 3; row++) {
            reels[col].children[row].classList.remove('symbol-spinning');
        }
    }
    
    // Generate final grid
    const finalGrid = generateRandomGrid();
    
    // Stop reels one by one
    for (let col = 0; col < 6; col++) {
        for (let row = 0; row < 3; row++) {
            reels[col].children[row].textContent = finalGrid[row][col];
        }
        reels[col].classList.add('reel-stopping');
        await new Promise(resolve => setTimeout(resolve, 100));
        reels[col].classList.remove('reel-stopping');
    }
    
    // Calculate winnings
    const { totalWin, winLines } = calculateAllWinnings(finalGrid, currentBet);
    
    if (totalWin > 0) {
        balance += totalWin;
        totalWon += totalWin;
        
        // Show win animation
        let winMessage = `🎉 WIN $${totalWin}! `;
        winLines.forEach(line => {
            if (line.line !== 'SCATTER') {
                winMessage += `${line.line} line: ${line.streak}x ${line.symbol} ($${line.amount}) `;
                // Animate winning symbols
                animateWinningSymbols(finalGrid, line);
            } else {
                winMessage += `✨ ${line.line}: +${line.amount} ✨ `;
            }
        });
        showMessage(winMessage);
    } else {
        showMessage(`💔 No wins! ${freeSpinsMode ? 'Free spin used.' : `Lost $${currentBet}.`} Keep spinning!`, true);
    }
    
    // Handle free spins
    if (freeSpinsMode) {
        freeSpinsRemaining--;
        updateFreeSpinsDisplay();
        
        if (freeSpinsRemaining === 0) {
            freeSpinsMode = false;
            showMessage('Free spins complete! Returning to normal mode.');
        }
    }
    
    totalSpins++;
    updateUI();
    
    // Check game over
    if (balance <= 0 && !freeSpinsMode) {
        showMessage("💀 GAME OVER! Refresh to play again 💀", true);
        spinBtn.disabled = true;
    } else {
        spinBtn.disabled = false;
    }
    
    isSpinning = false;
}

// Animate winning symbols
function animateWinningSymbols(grid, winLine) {
    if (winLine.line === 'SCATTER') return;
    
    const rowIndex = winLine.line === 'Top' ? 0 : winLine.line === 'Middle' ? 1 : 2;
    const streak = winLine.streak;
    
    for (let col = 0; col < streak; col++) {
        const symbolElement = reels[col].children[rowIndex];
        symbolElement.classList.add('symbol-win');
        setTimeout(() => {
            symbolElement.classList.remove('symbol-win');
        }, 500);
    }
}

// Build paytable
function buildPaytable() {
    const paytableGrid = document.getElementById('paytableGrid');
    paytableGrid.innerHTML = '';
    
    const regularSymbols = SYMBOLS_CONFIG.filter(s => !s.isWild && !s.isScatter);
    
    regularSymbols.forEach(config => {
        const item = document.createElement('div');
        item.className = 'paytable-item';
        const chance = ((config.weight / TOTAL_WEIGHT) * 100).toFixed(1);
        item.innerHTML = `
            <span class="symbol-display" style="color: ${config.color}">${config.symbol}</span>
            <div>
                <strong>${config.name}</strong>: ${config.value}x bet
                <div style="font-size:0.8em; opacity:0.7;">${chance}% chance</div>
            </div>
        `;
        paytableGrid.appendChild(item);
    });
}

// Modal controls
function openModal() {
    buildPaytable();
    modal.style.display = 'block';
}

function closeModal() {
    modal.style.display = 'none';
}

// Event Listeners
spinBtn.addEventListener('click', spinReels);

decreaseBetBtn.addEventListener('click', () => {
    if (!isSpinning && currentBet > 5) {
        currentBet -= 5;
        updateUI();
    }
});

increaseBetBtn.addEventListener('click', () => {
    if (!isSpinning && currentBet + 5 <= balance && currentBet < 500) {
        currentBet += 5;
        updateUI();
    } else if (currentBet >= 500) {
        showMessage("Maximum bet is $500", true);
    }
});

infoBtn.addEventListener('click', openModal);
closeBtn.addEventListener('click', closeModal);

window.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
});

// Initialize
buildPaytable();
updateUI();
showMessage("⚔️ PIXEL KINGDOM SLOTS - 3 Paylines! Left to right wins! Wilds & Scatters active! ⚔️");

// Add this to your existing JavaScript

// Speed Settings
const SPEED_SETTINGS = {
    normal: { interval: 100, class: 'reel-spinning-normal', duration: 1000 },
    fast: { interval: 50, class: 'reel-spinning-fast', duration: 700 },
    ultra: { interval: 25, class: 'reel-spinning-ultra', duration: 400 }
};
let currentSpeed = 'normal';
let spinAnimationInterval = null;

// Create speed control buttons
function addSpeedControls() {
    const controlsDiv = document.querySelector('.game-controls');
    const speedDiv = document.createElement('div');
    speedDiv.className = 'speed-controls';
    speedDiv.innerHTML = `
        <button class="speed-btn active" data-speed="normal">🐢 Normal</button>
        <button class="speed-btn" data-speed="fast">⚡ Fast</button>
        <button class="speed-btn" data-speed="ultra">🔥 Ultra</button>
    `;
    controlsDiv.insertBefore(speedDiv, controlsDiv.firstChild);
    
    // Add event listeners
    document.querySelectorAll('.speed-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentSpeed = btn.dataset.speed;
            showMessage(`Spin speed changed to ${currentSpeed.toUpperCase()} mode!`);
        });
    });
}

// Smooth spin animation
async function smoothSpinReels() {
    if (isSpinning) return;
    if (balance < currentBet && !freeSpinsMode) {
        showMessage("Insufficient balance! Game Over!", true);
        return;
    }
    
    isSpinning = true;
    
    if (!freeSpinsMode) {
        balance -= currentBet;
        totalBet += currentBet;
    }
    
    updateUI();
    spinBtn.disabled = true;
    
    // Add spinning class to all reels
    const speedConfig = SPEED_SETTINGS[currentSpeed];
    for (let col = 0; col < 6; col++) {
        reels[col].classList.add(speedConfig.class);
    }
    
    // Spin duration based on speed
    await new Promise(resolve => setTimeout(resolve, speedConfig.duration));
    
    // Remove spinning class
    for (let col = 0; col < 6; col++) {
        reels[col].classList.remove(speedConfig.class);
    }
    
    // Generate final grid
    const finalGrid = generateRandomGrid();
    
    // Smooth stop for each reel
    for (let col = 0; col < 6; col++) {
        // Update symbols with smooth transition
        for (let row = 0; row < 3; row++) {
            const symbolElement = reels[col].children[row];
            symbolElement.style.transform = 'scale(0.95)';
            symbolElement.style.opacity = '0.8';
            symbolElement.textContent = finalGrid[row][col];
            
            setTimeout(() => {
                symbolElement.style.transform = 'scale(1)';
                symbolElement.style.opacity = '1';
            }, 50);
        }
        
        reels[col].classList.add('reel-stopping');
        await new Promise(resolve => setTimeout(resolve, 120));
        reels[col].classList.remove('reel-stopping');
    }
    
    // Calculate winnings
    const { totalWin, winLines } = calculateAllWinnings(finalGrid, currentBet);
    
    if (totalWin > 0) {
        balance += totalWin;
        totalWon += totalWin;
        
        let winMessage = `🎉 WIN $${totalWin}! 🎉 `;
        winLines.forEach(line => {
            if (line.line !== 'SCATTER') {
                winMessage += `${line.line}: ${line.streak}x ${line.symbol} `;
                animateWinningSymbols(finalGrid, line);
            } else {
                winMessage += `✨ SCATTER! ✨ `;
            }
        });
        showMessage(winMessage);
        
        // Celebration effect
        document.querySelector('.slot-machine').style.animation = 'winPulse 0.5s ease-out';
        setTimeout(() => {
            document.querySelector('.slot-machine').style.animation = '';
        }, 500);
    } else {
        showMessage(`💔 No wins! ${freeSpinsMode ? 'Free spin used.' : `Lost $${currentBet}.`}`, true);
    }
    
    // Handle free spins
    if (freeSpinsMode) {
        freeSpinsRemaining--;
        updateFreeSpinsDisplay();
        
        if (freeSpinsRemaining === 0) {
            freeSpinsMode = false;
            showMessage('Free spins complete! Returning to normal mode.');
        }
    }
    
    totalSpins++;
    updateUI();
    
    if (balance <= 0 && !freeSpinsMode) {
        showMessage("💀 GAME OVER! Refresh to play again 💀", true);
        spinBtn.disabled = true;
    } else {
        spinBtn.disabled = false;
    }
    
    isSpinning = false;
}

// Add CSS animation for win pulse
const style = document.createElement('style');
style.textContent = `
    @keyframes winPulse {
        0%, 100% {
            box-shadow: 0 0 0 0 rgba(255, 215, 0, 0.7);
            transform: scale(1);
        }
        50% {
            box-shadow: 0 0 0 20px rgba(255, 215, 0, 0);
            transform: scale(1.02);
        }
    }
`;
document.head.appendChild(style);

// Initialize speed controls
addSpeedControls();

// Replace the spinReels function with smoothSpinReels
// Comment out the old spinReels and use this new one
// (Remove or comment the old spinReels function and rename this to spinReels)

// Final - rename smoothSpinReels to spinReels
window.spinReels = smoothSpinReels;