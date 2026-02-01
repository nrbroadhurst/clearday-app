import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import TaskIntake from '../Pages/TaskIntake.jsx'
import Review from '../Pages/Review.jsx'
import Schedule from '../Pages/Schedule.jsx'
import Focus from '../Pages/Focus.jsx'
import Reflection from '../Pages/Reflection.jsx'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/task-intake" replace />} />
      <Route path="/task-intake" element={<TaskIntake />} />
      <Route path="/review" element={<Review />} />
      <Route path="/schedule" element={<Schedule />} />
      <Route path="/focus" element={<Focus />} />
      <Route path="/reflection" element={<Reflection />} />
    </Routes>
  )
}

export default App
