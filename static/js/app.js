// State management
let allReleaseNotes = [];
let selectedUpdateId = null;

// DOM Elements
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const retryBtn = document.getElementById('retry-btn');
const feedStats = document.getElementById('feed-stats');

const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const feedContainer = document.getElementById('feed-container');

// Composer DOM Elements
const composerSection = document.querySelector('.composer-section');
const composerPlaceholder = document.getElementById('composer-placeholder');
const composerActive = document.getElementById('composer-active');
const deselectBtn = document.getElementById('deselect-btn');
const selectedDate = document.getElementById('selected-date');
const selectedBadge = document.getElementById('selected-badge');
const selectedSnippet = document.getElementById('selected-snippet');
const tweetTextarea = document.getElementById('tweet-textarea');
const tweetBtn = document.getElementById('tweet-btn');
const charCountNumber = document.getElementById('char-count-number');
const charProgressCircle = document.getElementById('char-progress-circle');

// Circle Circumference calculation for Progress Ring
// r = 14, Circumference = 2 * pi * r ≈ 87.964
const CIRCUMFERENCE = 2 * Math.PI * 14;
charProgressCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
charProgressCircle.style.strokeDashoffset = CIRCUMFERENCE;

/* ==========================================================================
   Data Fetching & Cache Management
   ========================================================================== */
async function fetchReleaseNotes(forceRefresh = false) {
    showState('loading');
    
    // Animate spinner during refresh
    refreshBtn.classList.add('disabled');
    refreshIcon.classList.add('spinning');
    
    try {
        const response = await fetch(`/api/release-notes?refresh=${forceRefresh}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        if (result.status === 'success') {
            allReleaseNotes = result.data;
            renderFeed();
        } else {
            throw new Error(result.message || 'Unknown error occurred');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        errorMessage.textContent = error.message;
        showState('error');
    } finally {
        refreshBtn.classList.remove('disabled');
        refreshIcon.classList.remove('spinning');
    }
}

/* ==========================================================================
   UI State Management
   ========================================================================== */
function showState(state) {
    loadingState.classList.add('hidden');
    errorState.classList.add('hidden');
    emptyState.classList.add('hidden');
    feedContainer.classList.add('hidden');
    
    if (state === 'loading') {
        loadingState.classList.remove('hidden');
    } else if (state === 'error') {
        errorState.classList.remove('hidden');
    } else if (state === 'empty') {
        emptyState.classList.remove('hidden');
    } else if (state === 'feed') {
        feedContainer.classList.remove('hidden');
    }
}

/* ==========================================================================
   Feed Rendering & Search/Filtering
   ========================================================================== */
function renderFeed() {
    const query = searchInput.value.toLowerCase().trim();
    const typeVal = typeFilter.value;
    
    feedContainer.innerHTML = '';
    let filteredCount = 0;
    
    allReleaseNotes.forEach(entry => {
        // Filter updates inside the entry
        const matchedUpdates = entry.updates.filter(update => {
            const matchesType = (typeVal === 'all' || update.type === typeVal);
            const matchesQuery = !query || 
                update.type.toLowerCase().includes(query) || 
                update.text.toLowerCase().includes(query) || 
                entry.date.toLowerCase().includes(query);
            return matchesType && matchesQuery;
        });
        
        if (matchedUpdates.length > 0) {
            filteredCount += matchedUpdates.length;
            
            // Create Date Group Element
            const groupEl = document.createElement('div');
            groupEl.className = 'date-group';
            
            const headingEl = document.createElement('div');
            headingEl.className = 'date-heading';
            headingEl.textContent = entry.date;
            groupEl.appendChild(headingEl);
            
            const cardsContainer = document.createElement('div');
            cardsContainer.className = 'update-card-container';
            
            matchedUpdates.forEach(update => {
                const cardEl = document.createElement('div');
                cardEl.className = `update-card type-${update.type}`;
                if (selectedUpdateId === update.id) {
                    cardEl.classList.add('selected');
                }
                
                // Add unique attributes to fetch on click
                cardEl.dataset.updateId = update.id;
                cardEl.dataset.date = entry.date;
                cardEl.dataset.link = entry.link;
                
                // Card Inner HTML
                cardEl.innerHTML = `
                    <div class="card-header">
                        <span class="badge badge-${update.type.toLowerCase()}">${update.type}</span>
                        <div class="card-actions">
                            <button class="action-icon-btn x-action share-tweet-trigger" title="Compose Tweet">
                                <i data-lucide="twitter"></i>
                            </button>
                            <button class="action-icon-btn copy-link-trigger" title="Copy Google Link">
                                <i data-lucide="copy"></i>
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        ${update.html}
                    </div>
                `;
                
                // Add event listeners for interaction
                cardEl.addEventListener('click', (e) => {
                    // Prevent trigger if clicking copy or links directly
                    if (e.target.closest('a') || e.target.closest('.copy-link-trigger')) {
                        return;
                    }
                    selectUpdate(update, entry);
                });
                
                // Share action trigger
                const shareBtn = cardEl.querySelector('.share-tweet-trigger');
                shareBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    selectUpdate(update, entry);
                });
                
                // Copy link action trigger
                const copyBtn = cardEl.querySelector('.copy-link-trigger');
                copyBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    copyToClipboard(entry.link);
                });
                
                cardsContainer.appendChild(cardEl);
            });
            
            groupEl.appendChild(cardsContainer);
            feedContainer.appendChild(groupEl);
        }
    });
    
    // Update stats
    feedStats.textContent = `Showing ${filteredCount} update${filteredCount !== 1 ? 's' : ''}`;
    
    if (filteredCount === 0) {
        showState('empty');
    } else {
        showState('feed');
    }
    
    // Refresh SVG icons
    lucide.createIcons();
}

/* ==========================================================================
   Composer Core Logic
   ========================================================================== */
function selectUpdate(update, entry) {
    selectedUpdateId = update.id;
    
    // Highlight active card
    document.querySelectorAll('.update-card').forEach(card => {
        if (card.dataset.updateId === update.id) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    // Setup composer panel data
    selectedDate.textContent = entry.date;
    selectedBadge.className = `badge badge-${update.type.toLowerCase()}`;
    selectedBadge.textContent = update.type;
    selectedSnippet.textContent = update.text;
    
    // Draft tweet text with truncation to ensure fit
    tweetTextarea.value = generateDefaultTweet(update, entry);
    updateCharCounter();
    
    // Toggle composer view
    composerPlaceholder.classList.add('hidden');
    composerActive.classList.remove('hidden');
    
    // Mobile viewport overlay trigger
    if (window.innerWidth <= 992) {
        composerSection.classList.add('open');
    }
}

function deselectUpdate() {
    selectedUpdateId = null;
    document.querySelectorAll('.update-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    composerActive.classList.add('hidden');
    composerPlaceholder.classList.remove('hidden');
    composerSection.classList.remove('open');
}

function generateDefaultTweet(update, entry) {
    const hashtag = "#GoogleCloud #BigQuery";
    const header = `📢 BigQuery ${update.type} (${entry.date}):\n\n`;
    const link = `\n\nRead more: ${entry.link}`;
    
    const maxTextLength = 280 - header.length - link.length - hashtag.length - 6; // buffer
    let mainText = update.text;
    
    if (mainText.length > maxTextLength) {
        mainText = mainText.substring(0, maxTextLength - 3) + "...";
    }
    
    return `${header}${mainText}${link}\n${hashtag}`;
}

function updateCharCounter() {
    const len = tweetTextarea.value.length;
    const remaining = 280 - len;
    
    charCountNumber.textContent = remaining;
    
    // Calculate progress ring
    const percentage = Math.min(len / 280, 1);
    const strokeOffset = CIRCUMFERENCE - (percentage * CIRCUMFERENCE);
    charProgressCircle.style.strokeDashoffset = strokeOffset;
    
    // Color states for warnings
    if (remaining < 0) {
        charProgressCircle.className.baseVal = 'progress-ring__circle error';
        charCountNumber.className = 'char-count-number error';
        tweetBtn.classList.add('disabled');
        tweetBtn.disabled = true;
    } else if (remaining <= 20) {
        charProgressCircle.className.baseVal = 'progress-ring__circle warning';
        charCountNumber.className = 'char-count-number warning';
        tweetBtn.classList.remove('disabled');
        tweetBtn.disabled = false;
    } else {
        charProgressCircle.className.baseVal = 'progress-ring__circle';
        charCountNumber.className = 'char-count-number';
        tweetBtn.classList.remove('disabled');
        tweetBtn.disabled = false;
    }
}

/* ==========================================================================
   Helper Utilities
   ========================================================================== */
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        // Temporary feedback Toast
        showToast('Link copied to clipboard!');
    }).catch(err => {
        console.error('Could not copy link: ', err);
    });
}

function showToast(message) {
    // Create a beautiful floating toast
    const toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = '24px';
    toast.style.left = '50%';
    toast.style.transform = 'translateX(-50%) translateY(100px)';
    toast.style.background = 'rgba(17, 24, 39, 0.9)';
    toast.style.color = '#fff';
    toast.style.padding = '12px 24px';
    toast.style.borderRadius = '30px';
    toast.style.border = '1px solid rgba(255,255,255,0.1)';
    toast.style.backdropFilter = 'blur(10px)';
    toast.style.fontSize = '14px';
    toast.style.fontWeight = '500';
    toast.style.boxShadow = '0 10px 25px -5px rgba(0,0,0,0.5)';
    toast.style.zIndex = '9999';
    toast.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // Force layout reflow
    toast.offsetHeight;
    
    // Animate up
    toast.style.transform = 'translateX(-50%) translateY(0)';
    
    setTimeout(() => {
        toast.style.transform = 'translateX(-50%) translateY(100px)';
        setTimeout(() => {
            document.body.removeChild(toast);
        }, 400);
    }, 2500);
}

/* ==========================================================================
   Event Listeners Setup
   ========================================================================== */
function setupEventListeners() {
    // Search and Filter triggers
    searchInput.addEventListener('input', renderFeed);
    typeFilter.addEventListener('change', renderFeed);
    
    // Refresh action
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Deselect Composer action
    deselectBtn.addEventListener('click', deselectUpdate);
    
    // Textarea input watcher
    tweetTextarea.addEventListener('input', updateCharCounter);
    
    // Post to Twitter action
    tweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    });
    
    // Close composer when clicking outside it in mobile layout
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 992 && 
            composerSection.classList.contains('open') && 
            !composerSection.contains(e.target) && 
            !e.target.closest('.update-card') &&
            !e.target.closest('.share-tweet-trigger')) {
            deselectUpdate();
        }
    });
}

// Initial Launch
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    fetchReleaseNotes(false);
});
