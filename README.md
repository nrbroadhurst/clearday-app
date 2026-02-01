# ClearDay

A gentle task planning app designed for neurodivergent professionals.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up Base44 API:**
   - Update `api/base44Client.js` with your actual Base44 API credentials
   - Replace the mock implementations with real API calls

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   - Navigate to `http://localhost:5173` (or the port shown in terminal)

## Project Structure

- `Pages/` - Main page components (TaskIntake, Schedule, Focus, Reflection)
- `Components/` - Reusable UI components
- `api/` - API client configuration
- `lib/` - Utility functions
- `Entities/` - Data model schemas

## Features

- AI-powered schedule generation
- Gentle, supportive interface
- Focus timer with encouraging messages
- Reflection system for continuous improvement
- Adaptive scheduling based on user feedback
