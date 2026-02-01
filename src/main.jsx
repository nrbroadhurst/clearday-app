import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ColorCustomizationProvider } from '../contexts/ColorCustomizationContext.jsx'
import App from './App'
import Layout from '../Layout.jsx'
import './index.css'

const queryClient = new QueryClient()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ColorCustomizationProvider>
          <Layout>
            <App />
          </Layout>
        </ColorCustomizationProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
