document.addEventListener('DOMContentLoaded', function() {
    const searchForm = document.getElementById('searchForm');
    const resultsContainer = document.getElementById('resultsContainer');
    const loadingIndicator = document.getElementById('loading');
    const resultsCount = document.getElementById('resultsCount');
    const resetBtn = document.getElementById('resetBtn');
    
    // Set default dates (last 7 days)
    const today = new Date();
    const weekAgo = new Date();
    weekAgo.setDate(today.getDate() - 7);
    
    document.getElementById('fromDate').valueAsDate = weekAgo;
    document.getElementById('toDate').valueAsDate = today;
    
    // මේක තියෙනවද check කරන්න:
const BACKEND_URL = 'http://localhost:3000';

// අවශ්‍ය නම් මේවා try කරන්න:
// const BACKEND_URL = 'http://127.0.0.1:3000';
// const BACKEND_URL = 'http://localhost:3000/';
    
    // Test backend connection on load
    testBackendConnection();
    
    // Handle form submission
    searchForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        // Show loading indicator
        loadingIndicator.classList.remove('d-none');
        resultsContainer.innerHTML = '';
        resultsCount.textContent = 'Loading...';
        
        // Collect form data
        const searchParams = {
            keyword: document.getElementById('keyword').value,
            from: document.getElementById('fromDate').value,
            to: document.getElementById('toDate').value,
            language: document.getElementById('language').value,
            sources: document.getElementById('sources').value,
            sortBy: document.getElementById('sortBy').value,
            pageSize: 20
        };
        
        try {
            // Build query string
            const queryParams = new URLSearchParams();
            Object.keys(searchParams).forEach(key => {
                if (searchParams[key]) {
                    queryParams.append(key, searchParams[key]);
                }
            });
            
            console.log('Fetching from:', `${BACKEND_URL}/api/news?${queryParams}`);
            
            // Fetch news from backend with timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);
            
            const response = await fetch(`${BACKEND_URL}/api/news?${queryParams}`, {
                signal: controller.signal,
                headers: {
                    'Accept': 'application/json'
                }
            });
            
            clearTimeout(timeoutId);
            
            // Check if response is OK
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Hide loading indicator
            loadingIndicator.classList.add('d-none');
            
            // Display results
            if (data.articles && data.articles.length > 0) {
                displayResults(data.articles);
                resultsCount.textContent = `${data.articles.length} articles`;
            } else if (data.error) {
                displayError(data.error, data.message || 'Unknown error');
                resultsCount.textContent = 'Error';
            } else {
                displayNoResults();
                resultsCount.textContent = '0 articles';
            }
        } catch (error) {
            console.error('Error fetching news:', error);
            loadingIndicator.classList.add('d-none');
            
            if (error.name === 'AbortError') {
                displayError('Request Timeout', 'The request took too long. Please try again.');
            } else {
                displayError('Failed to fetch', error.message);
            }
            
            resultsCount.textContent = 'Error';
        }
    });
    
    // Reset form
    resetBtn.addEventListener('click', function() {
        searchForm.reset();
        document.getElementById('fromDate').valueAsDate = weekAgo;
        document.getElementById('toDate').valueAsDate = today;
        document.getElementById('language').value = 'en';
        document.getElementById('sortBy').value = 'publishedAt';
        
        resultsContainer.innerHTML = `
            <div class="text-center text-muted py-5">
                <i class="bi bi-newspaper display-1"></i>
                <h4 class="mt-3">No results yet</h4>
                <p>Enter your search criteria and click "Search News" to find articles</p>
            </div>
        `;
        resultsCount.textContent = '0 articles';
    });
    
    // Function to test backend connection
    async function testBackendConnection() {
        try {
            const response = await fetch(`${BACKEND_URL}/health`, { timeout: 5000 });
            if (response.ok) {
                console.log('✅ Backend connection successful');
            } else {
                console.warn('⚠️ Backend responded with error');
            }
        } catch (error) {
            console.error('❌ Cannot connect to backend:', error.message);
            
            // Show warning in UI
            const warningHtml = `
                <div class="alert alert-warning alert-dismissible fade show" role="alert">
                    <strong>Backend Connection Issue!</strong> 
                    Make sure the backend server is running on ${BACKEND_URL}
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;
            
            // Add warning at top of page
            document.querySelector('.container').insertAdjacentHTML('afterbegin', warningHtml);
        }
    }
    
    // Function to display results
    function displayResults(articles) {
        let html = '';
        
        if (!articles || articles.length === 0) {
            displayNoResults();
            return;
        }
        
        articles.forEach(article => {
            const publishedDate = new Date(article.publishedAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            
            // Handle missing image
            const imageHtml = article.urlToImage ? 
                `<div class="col-md-4">
                    <img src="${article.urlToImage}" alt="${article.title}" 
                         class="img-fluid article-image w-100" style="height: 180px;"
                         onerror="this.onerror=null; this.style.display='none';">
                </div>` : '';
            
            const contentClass = article.urlToImage ? 'col-md-8' : 'col-12';
            
            html += `
                <div class="news-article">
                    <div class="row">
                        <div class="${contentClass}">
                            <h5>
                                <a href="${article.url}" target="_blank" class="article-title">
                                    ${article.title || 'No Title'}
                                </a>
                            </h5>
                            <div class="article-source mb-2">
                                <span class="badge badge-source me-2">${article.source?.name || 'Unknown Source'}</span>
                                <span>${publishedDate}</span>
                            </div>
                            <p class="article-description">${article.description || 'No description available'}</p>
                            <div class="article-footer d-flex justify-content-between">
                                <span>Author: ${article.author || 'Unknown'}</span>
                                <a href="${article.url}" target="_blank" class="btn btn-sm btn-outline-primary">
                                    Read Full Article <i class="bi bi-box-arrow-up-right"></i>
                                </a>
                            </div>
                        </div>
                        ${imageHtml}
                    </div>
                </div>
            `;
        });
        
        resultsContainer.innerHTML = html;
    }
    
    // Function to display no results message
    function displayNoResults() {
        resultsContainer.innerHTML = `
            <div class="text-center text-muted py-5">
                <i class="bi bi-search display-1"></i>
                <h4 class="mt-3">No articles found</h4>
                <p>Try adjusting your search criteria</p>
            </div>
        `;
    }
    
    // Function to display error
    function displayError(title, message) {
        resultsContainer.innerHTML = `
            <div class="alert alert-danger">
                <h5><i class="bi bi-exclamation-triangle"></i> ${title}</h5>
                <p>${message}</p>
                <hr>
                <p class="mb-1"><strong>Troubleshooting steps:</strong></p>
                <ol class="mb-0">
                    <li>Make sure backend server is running</li>
                    <li>Check if NewsAPI key is valid in .env file</li>
                    <li>Verify your internet connection</li>
                    <li>Check browser console for detailed errors</li>
                </ol>
            </div>
        `;
    }
});

const images = [
    "image/newsapi23.jpg",
    "image/newsapp.jpg",
    "image/newsapi26.jpg",
    "image/newsapi25.jpg",
    "image/newsapi16.jpg"
];

let current = 0;
const header = document.querySelector(".hero-header");

// first image
header.style.backgroundImage = `url(${images[0]})`;

setInterval(() => {
    current = (current + 1) % images.length;
    header.style.backgroundImage = `url(${images[current]})`;
}, 4000); // 4 seconds per image

// Simple script for the chat button
        document.querySelector('.chat-button').addEventListener('click', function() {
            alert("Hello! Thank you for your interest in Shear & Style Salon. How can we help you today?");
        });
        
        // Add current year to copyright (optional)
        document.addEventListener('DOMContentLoaded', function() {
            const yearSpan = document.querySelector('.current-year');
            if (yearSpan) {
                yearSpan.textContent = new Date().getFullYear();
            }
        });

        
document.querySelectorAll('.service').forEach(service => {
  service.addEventListener('mouseenter', () => {
    service.style.transform = 'scale(1.03)';
    service.style.transition = '0.3s ease';
  });

  service.addEventListener('mouseleave', () => {
    service.style.transform = 'scale(1)';
  });
});


document.querySelectorAll('.image img').forEach(img => {
  img.addEventListener('mouseenter', () => {
    img.style.transform = 'scale(1.1)';
    img.style.transition = '0.4s ease';
  });

  img.addEventListener('mouseleave', () => {
    img.style.transform = 'scale(1)';
  });
});


document.querySelectorAll('.service a').forEach(button => {
  button.addEventListener('click', (e) => {
    e.preventDefault();
    const serviceName = button.previousElementSibling.innerText;
    alert(`Booking selected for: ${serviceName}`);
    // window.location.href = "booking.html";
  });
});

const services = document.querySelectorAll('.service');

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = 1;
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.2 });

services.forEach(service => {
  service.style.opacity = 0;
  service.style.transform = 'translateY(40px)';
  service.style.transition = '0.6s ease';
  observer.observe(service);
});







