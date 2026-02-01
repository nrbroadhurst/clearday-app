import React from 'react';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-cream">
      <style>{`
        :root {
          --cream: #FAF9F6;
          --sage: #8B9B8B;
          --sage-dark: #6B7B6B;
          --blue: #7B9CB8;
          --stone-50: #FAFAF9;
          --stone-100: #F5F5F4;
          --stone-200: #E7E5E4;
          --stone-300: #D6D3D1;
          --stone-400: #A8A29E;
          --stone-500: #78716C;
          --stone-600: #57534E;
          --stone-700: #44403C;
          --stone-800: #292524;
        }
        
        .bg-cream { background-color: var(--cream); }
        .bg-sage { background-color: var(--sage); }
        .bg-sage-dark { background-color: var(--sage-dark); }
        .bg-blue { background-color: var(--blue); }
        
        .text-sage { color: var(--sage); }
        .text-sage-dark { color: var(--sage-dark); }
        .text-blue { color: var(--blue); }
        
        .border-sage { border-color: var(--sage); }
        .border-sage-dark { border-color: var(--sage-dark); }
        .border-blue { border-color: var(--blue); }
        
        .hover\\:bg-sage:hover { background-color: var(--sage); }
        .hover\\:bg-sage-dark:hover { background-color: var(--sage-dark); }
        .hover\\:border-sage:hover { border-color: var(--sage); }
        
        .bg-sage\\/5 { background-color: rgba(139, 155, 139, 0.05); }
        .bg-sage\\/10 { background-color: rgba(139, 155, 139, 0.1); }
        .bg-sage\\/20 { background-color: rgba(139, 155, 139, 0.2); }
        
        .border-l-sage { border-left-color: var(--sage); }
        .border-l-sage\\/50 { border-left-color: rgba(139, 155, 139, 0.5); }
        .border-l-blue { border-left-color: var(--blue); }
        .border-l-blue\\/60 { border-left-color: rgba(123, 156, 184, 0.6); }
        
        .ring-sage\\/20 { --tw-ring-color: rgba(139, 155, 139, 0.2); }
        .focus\\:border-sage:focus { border-color: var(--sage); }
        .focus\\:ring-sage\\/20:focus { --tw-ring-color: rgba(139, 155, 139, 0.2); }
        
        .text-sage-dark\\/80 { color: rgba(107, 123, 107, 0.8); }
        
        /* Smooth animations */
        * {
          transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        /* Font settings for readability */
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          letter-spacing: -0.01em;
        }
        
        /* Custom scrollbar */
        ::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        
        ::-webkit-scrollbar-thumb {
          background: var(--stone-300);
          border-radius: 3px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: var(--stone-400);
        }
        
      `}</style>
      {children}
    </div>
  );
}
