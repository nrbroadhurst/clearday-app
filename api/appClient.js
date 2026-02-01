// App API Client - LocalStorage Implementation for Development
// Persists data in browser localStorage

const STORAGE_KEYS = {
  tasks: 'base44_tasks',
  schedules: 'base44_schedules',
  reflections: 'base44_reflections',
};

// Helper: Get all items for an entity type
function getAll(entityType) {
  const key = STORAGE_KEYS[entityType];
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

// Helper: Save all items for an entity type
function saveAll(entityType, items) {
  const key = STORAGE_KEYS[entityType];
  localStorage.setItem(key, JSON.stringify(items));
}

// Helper: Generate unique ID
function generateId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Helper: Filter items by exact match query
function filterItems(items, query) {
  if (!query || Object.keys(query).length === 0) {
    return items;
  }
  return items.filter(item => {
    return Object.keys(query).every(key => {
      return item[key] === query[key];
    });
  });
}

// Helper: Sort items
function sortItems(items, sort) {
  if (!sort) return items;
  
  const isDescending = sort.startsWith('-');
  const field = isDescending ? sort.substring(1) : sort;
  
  return [...items].sort((a, b) => {
    const aVal = a[field];
    const bVal = b[field];
    
    if (aVal === undefined && bVal === undefined) return 0;
    if (aVal === undefined) return 1;
    if (bVal === undefined) return -1;
    
    if (aVal < bVal) return isDescending ? 1 : -1;
    if (aVal > bVal) return isDescending ? -1 : 1;
    return 0;
  });
}

// Entity handler factory
function createEntityHandler(entityType, idPrefix) {
  return {
    create: async (data) => {
      const items = getAll(entityType);
      const newItem = {
        id: generateId(idPrefix),
        created_date: new Date().toISOString(),
        ...data,
      };
      items.push(newItem);
      saveAll(entityType, items);
      console.log(`[App] Created ${entityType}:`, newItem);
      return newItem;
    },
    
    filter: async (query = {}, sort, limit) => {
      let items = getAll(entityType);
      items = filterItems(items, query);
      items = sortItems(items, sort);
      if (limit && limit > 0) {
        items = items.slice(0, limit);
      }
      console.log(`[App] Filtered ${entityType}:`, { query, sort, limit, count: items.length });
      return items;
    },
    
    update: async (id, data) => {
      const items = getAll(entityType);
      const index = items.findIndex(item => item.id === id);
      if (index === -1) {
        throw new Error(`${entityType} with id ${id} not found`);
      }
      const updatedItem = {
        ...items[index],
        ...data,
        id, // Ensure ID doesn't change
      };
      items[index] = updatedItem;
      saveAll(entityType, items);
      console.log(`[App] Updated ${entityType}:`, updatedItem);
      return updatedItem;
    },
  };
}

// Seed function - runs once when localStorage is empty
function seedData() {
  const hasTasks = getAll('tasks').length > 0;
  if (hasTasks) return; // Already seeded
  
  console.log('[App] Seeding initial data...');
  
  // Create a sample task
  const sampleTask = {
    id: generateId('task'),
    created_date: new Date().toISOString(),
    raw_input: 'Review project proposal and prepare presentation slides',
    status: 'pending',
  };
  
  const tasks = [sampleTask];
  saveAll('tasks', tasks);
  
  console.log('[App] Seed data created');
}

// Initialize seed data on first load
if (typeof window !== 'undefined') {
  seedData();
}

export const appClient = {
  entities: {
    Task: createEntityHandler('tasks', 'task'),
    Schedule: createEntityHandler('schedules', 'schedule'),
    Reflection: createEntityHandler('reflections', 'reflection'),
  },
  integrations: {
    Core: {
      InvokeLLM: async ({ prompt, response_json_schema }) => {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/979bb99f-cac3-4c07-8b77-85ceab78004a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'appClient.js:141',message:'InvokeLLM entry',data:{promptLength:prompt.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
        console.log('[App] Invoking LLM via API...');
        
        try {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/979bb99f-cac3-4c07-8b77-85ceab78004a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'appClient.js:145',message:'Fetch request starting',data:{url:'/api/invoke-llm'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
          // #endregion
          const response = await fetch('http://localhost:3001/api/invoke-llm', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ prompt, response_json_schema }),
          });

          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/979bb99f-cac3-4c07-8b77-85ceab78004a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'appClient.js:153',message:'Fetch response received',data:{ok:response.ok,status:response.status,statusText:response.statusText},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
          // #endregion

          if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Unknown error', message: 'Failed to connect to API server' }));
            const errorMessage = error.message || error.error || `HTTP ${response.status}: ${response.statusText}`;
            // #region agent log
            fetch('http://127.0.0.1:7242/ingest/979bb99f-cac3-4c07-8b77-85ceab78004a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'appClient.js:156',message:'API error response',data:{errorMessage,status:response.status},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
            // #endregion
            console.error('[App] API error:', errorMessage);
            throw new Error(errorMessage);
          }

          const data = await response.json();
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/979bb99f-cac3-4c07-8b77-85ceab78004a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'appClient.js:161',message:'LLM response parsed',data:{hasBlocks:!!data.blocks,blockCount:data.blocks?.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
          // #endregion
          console.log('[App] LLM response received');
          return data;
        } catch (error) {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/979bb99f-cac3-4c07-8b77-85ceab78004a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'appClient.js:164',message:'InvokeLLM catch block',data:{error:error.message,stack:error.stack,name:error.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
          // #endregion
          console.error('[App] LLM invocation failed:', error);
          throw error;
        }
      },
    },
  },
};
