export function createPageUrl(pageName) {
  const routes = {
    'TaskIntake': '/task-intake',
    'Schedule': '/schedule',
    'Focus': '/focus',
    'Reflection': '/reflection',
  }
  return routes[pageName] || '/'
}
