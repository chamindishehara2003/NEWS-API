const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS
app.use(cors());
app.use(express.json());

// Get API key from .env
const NEWS_API_KEY = process.env.NEWS_API_KEY;
const NEWS_API_URL = 'https://newsapi.org/v2/everything';

// ==================== AVAILABLE NEWS SOURCES ====================
const AVAILABLE_SOURCES = [
    { id: 'bbc-news', name: 'BBC News', country: 'gb', language: 'en' },
    { id: 'cnn', name: 'CNN', country: 'us', language: 'en' },
    { id: 'fox-news', name: 'Fox News', country: 'us', language: 'en' },
    { id: 'the-guardian-uk', name: 'The Guardian', country: 'gb', language: 'en' },
    { id: 'the-new-york-times', name: 'New York Times', country: 'us', language: 'en' },
    { id: 'reuters', name: 'Reuters', country: 'us', language: 'en' },
    { id: 'associated-press', name: 'Associated Press', country: 'us', language: 'en' },
    { id: 'techcrunch', name: 'TechCrunch', country: 'us', language: 'en' },
    { id: 'wired', name: 'Wired', country: 'us', language: 'en' },
    { id: 'bloomberg', name: 'Bloomberg', country: 'us', language: 'en' },
    { id: 'business-insider', name: 'Business Insider', country: 'us', language: 'en' },
    { id: 'espn', name: 'ESPN', country: 'us', language: 'en' },
    { id: 'bbc-sport', name: 'BBC Sport', country: 'gb', language: 'en' },
    { id: 'abc-news', name: 'ABC News', country: 'au', language: 'en' },
    { id: 'google-news', name: 'Google News', country: 'us', language: 'en' }
];

// ==================== HELPER FUNCTIONS ====================

// Generate mock data
function getMockNews(keyword, sources = null) {
    let filteredSources = AVAILABLE_SOURCES;
    
    if (sources) {
        const sourceIds = sources.split(',').map(s => s.trim());
        filteredSources = AVAILABLE_SOURCES.filter(source => 
            sourceIds.includes(source.id)
        );
    }
    
    const articles = filteredSources.map((source, index) => ({
        source: { id: source.id, name: source.name },
        author: `${source.name} Reporter`,
        title: `${keyword} News from ${source.name}`,
        description: `Latest ${keyword} updates and reports from ${source.name}.`,
        url: `https://${source.id}.com/article/${index}`,
        urlToImage: `https://images.unsplash.com/photo-1581094794${267 + index}?w=600`,
        publishedAt: new Date(Date.now() - index * 3600000).toISOString(),
        content: `This is a sample article about ${keyword} from ${source.name}. In production, this would be real content from the news source.`
    }));
    
    return {
        status: "ok",
        totalResults: articles.length,
        articles: articles.slice(0, 10), // Limit to 10 articles
        sourcesUsed: filteredSources.map(s => s.name)
    };
}

// ==================== ROUTES ====================

// 1. Get available sources
app.get('/api/sources-list', (req, res) => {
    res.json({
        status: "ok",
        sources: AVAILABLE_SOURCES,
        count: AVAILABLE_SOURCES.length,
        note: "These are pre-defined sources that work with NewsAPI"
    });
});

// 2. Main news endpoint with SOURCE FILTER FIX
app.get('/api/news', async (req, res) => {
    const { 
        keyword = 'technology', 
        language = 'en', 
        pageSize = 10,
        sources: sourcesParam,
        from,
        to,
        sortBy = 'publishedAt'
    } = req.query;
    
    console.log('📡 News request:', { keyword, sourcesParam, language });
    
    // Check if we should use mock data
    const useMockData = !NEWS_API_KEY || NEWS_API_KEY.includes('test') || NEWS_API_KEY.length < 30;
    
    if (useMockData) {
        console.log('🔧 Using mock data');
        return res.json(getMockNews(keyword, sourcesParam));
    }
    
    try {
        // Prepare API parameters
        const params = {
            apiKey: NEWS_API_KEY,
            q: keyword,
            language: language,
            pageSize: parseInt(pageSize),
            sortBy: sortBy
        };
        
        // ✅ FIXED: Add sources parameter correctly
        if (sourcesParam) {
            // Validate and format sources
            const sourceIds = sourcesParam.split(',').map(s => s.trim());
            const validSources = sourceIds.filter(id => 
                AVAILABLE_SOURCES.some(source => source.id === id)
            );
            
            if (validSources.length > 0) {
                params.sources = validSources.join(',');
                console.log('✅ Filtering by sources:', params.sources);
            } else {
                console.log('⚠️ No valid sources found, using all');
            }
        }
        
        // Add date filters
        if (from) params.from = from;
        if (to) params.to = to;
        
        console.log('🌐 Calling NewsAPI with params:', { ...params, apiKey: '***' });
        
        // Make API call
        const response = await axios.get(NEWS_API_URL, {
            params: params,
            timeout: 15000
        });
        
        console.log('✅ NewsAPI response received');
        
        // Return data with source info
        res.json({
            ...response.data,
            requestParams: {
                keyword,
                sources: sourcesParam,
                language,
                sourceCount: sourcesParam ? sourcesParam.split(',').length : 'All'
            }
        });
        
    } catch (error) {
        console.error('❌ NewsAPI Error:', error.response?.status, error.message);
        
        // Return mock data on error
        res.json({
            ...getMockNews(keyword, sourcesParam),
            note: 'Using mock data due to API error',
            error: error.message,
            errorCode: error.response?.status
        });
    }
});

// 3. Get news by specific source
app.get('/api/news/source/:sourceId', async (req, res) => {
    const { sourceId } = req.params;
    const { keyword = '', pageSize = 10 } = req.query;
    
    console.log(`📡 News from source: ${sourceId}`);
    
    // Validate source
    const validSource = AVAILABLE_SOURCES.find(s => s.id === sourceId);
    if (!validSource) {
        return res.status(400).json({
            error: 'Invalid source',
            availableSources: AVAILABLE_SOURCES.map(s => ({ id: s.id, name: s.name }))
        });
    }
    
    try {
        const params = {
            apiKey: NEWS_API_KEY,
            sources: sourceId,
            q: keyword || 'a', // Minimum search term
            pageSize: parseInt(pageSize),
            sortBy: 'publishedAt'
        };
        
        const response = await axios.get(NEWS_API_URL, { params });
        
        res.json({
            ...response.data,
            source: validSource
        });
        
    } catch (error) {
        res.json(getMockNews(keyword || 'news', sourceId));
    }
});

// 4. Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        server: 'News API with Source Filter',
        port: PORT,
        sourcesAvailable: AVAILABLE_SOURCES.length,
        apiKeyStatus: NEWS_API_KEY ? 'Set' : 'Not Set'
    });
});

// 5. Test endpoint
app.get('/api/test', (req, res) => {
    res.json({
        success: true,
        message: 'API is working with source filter!',
        endpoints: {
            news: '/api/news?keyword=tech&sources=bbc-news,cnn',
            sources: '/api/sources-list',
            sourceNews: '/api/news/source/bbc-news'
        }
    });
});

// ==================== START SERVER ====================

app.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log('🚀 NEWS API WITH SOURCE FILTER');
    console.log('='.repeat(60));
    console.log(`📍 Server: http://localhost:${PORT}`);
    console.log(`📡 Sources: http://localhost:${PORT}/api/sources-list`);
    console.log(`📰 Example: http://localhost:${PORT}/api/news?sources=bbc-news,cnn`);
    console.log('='.repeat(60));
    
    // API key status
    if (NEWS_API_KEY && NEWS_API_KEY.length > 30) {
        console.log(`🔑 API Key: ${NEWS_API_KEY.substring(0, 10)}... (${NEWS_API_KEY.length} chars)`);
        console.log('✅ Using REAL NewsAPI');
    } else {
        console.log('⚠️ Using MOCK DATA - Add real API key to .env');
        console.log('💡 Get free key: https://newsapi.org/register');
    }
    
    console.log('='.repeat(60));
    console.log('Available Sources:');
    AVAILABLE_SOURCES.forEach((source, i) => {
        console.log(`${i+1}. ${source.id.padEnd(20)} - ${source.name}`);
    });
    console.log('='.repeat(60));
});